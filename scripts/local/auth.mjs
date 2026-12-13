import { argon2, createHash, createHmac, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const derive = promisify(argon2);
const digest = (value) => createHash('sha256').update(value).digest('hex');
const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
const safeEqual = (one, two) => one.length === two.length && timingSafeEqual(one, two);
const invalid = () => Response.json({ code: 'invalid_credentials', msg: 'Invalid credentials' }, { status: 400 });
const denied = () => Response.json({ code: 'bad_jwt', msg: 'Authentication required' }, { status: 401 });
const validPassword = (value) => typeof value === 'string' && value.length >= 8 && Buffer.byteLength(value) <= 72;

async function hash(password, salt = randomBytes(16)) {
  const key = await derive('argon2id', { message: password, nonce: salt, parallelism: 1, tagLength: 32, memory: 19456, passes: 3 });
  return `argon2id:${salt.toString('hex')}:${key.toString('hex')}`;
}

function publicUser(row) {
  return { id: row.id, aud: 'authenticated', role: 'authenticated', email: row.email,
    app_metadata: row.raw_app_meta_data, user_metadata: row.raw_user_meta_data, created_at: row.created_at };
}

export function makeAuth(db, settings) {
  const signature = (value) => createHmac('sha256', settings.jwt).update(value).digest();
  const missingHash = hash(randomBytes(24).toString('hex').slice(0, 48));
  function sign(claims) {
    const value = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode(claims)}`;
    return `${value}.${signature(value).toString('base64url')}`;
  }
  async function verify(token) {
    if (!token || token.length > 4096) return null;
    try {
      const [head, body, mac, extra] = token.split('.');
      if (extra || !mac || !safeEqual(Buffer.from(mac, 'base64url'), signature(`${head}.${body}`))) return null;
      const claims = JSON.parse(Buffer.from(body, 'base64url').toString());
      if (claims.role !== 'authenticated' || claims.exp <= Date.now() / 1000) return null;
      const { rows } = await db.query('select 1 from auth.sessions where id=$1 and user_id=$2 and expires_at>now()', [claims.session_id, claims.sub]);
      return rows.length ? claims : null;
    } catch { return null; }
  }
  function sessionResponse(row, sessionId, refresh) {
    const iat = Math.floor(Date.now() / 1000);
    const claims = { iss: settings.issuer, sub: row.id, aud: 'authenticated', role: 'authenticated', email: row.email,
      iat, exp: iat + 3600, session_id: sessionId, app_metadata: row.raw_app_meta_data };
    return Response.json({ access_token: sign(claims), refresh_token: refresh, token_type: 'bearer',
      expires_in: 3600, expires_at: claims.exp, user: publicUser(row) });
  }
  async function create(attrs) {
    if (!/^(?:mobile-91[6-9][0-9]{9}|admin-(?:gitesh_admin|ritesh_admin))@accounts\.khet-kahani\.invalid$/.test(attrs.email ?? '')
      || !validPassword(attrs.password)) return null;
    const { rows } = await db.query(`insert into auth.users(id,email,password_hash,raw_app_meta_data,raw_user_meta_data)
      values($1,$2,$3,$4,$5) returning *`, [randomUUID(), attrs.email, await hash(attrs.password), JSON.stringify(attrs.app_metadata ?? {}), JSON.stringify(attrs.user_metadata ?? {})]);
    return rows[0];
  }
  async function seedAdmins(credentials) {
    for (const [username, name] of [['gitesh_admin','GITESH MANGULLE'],['ritesh_admin','RITESH MANGULLE']]) {
      const email = `admin-${username}@accounts.khet-kahani.invalid`;
      const existing = (await db.query('select id from auth.users where email=$1', [email])).rows[0];
      if (existing) {
        const role = (await db.query('select role from public.account_roles where user_id=$1',[existing.id])).rows[0];
        if (!role) await db.query("select public.provision_password_account($1,'admin')",[existing.id]);
        else if (role.role !== 'admin') throw new Error('Administrator alias is already assigned to a different role');
        continue;
      }
      const row = await create({ email, password: credentials[username], app_metadata: { khet_kind: 'admin' }, user_metadata: { full_name: name } });
      if (!row) throw new Error('Invalid local administrator credential file');
      await db.query("select public.provision_password_account($1,'admin')", [row.id]);
    }
  }
  async function request(req, path, role, claims) {
    const method = req.method;
    if (path === '/token' && method === 'POST') {
      const input = await req.json();
      const grant = new URL(req.url).searchParams.get('grant_type');
      if (grant === 'password') {
        if (typeof input.email !== 'string' || typeof input.password !== 'string' || Buffer.byteLength(input.password)>72) return invalid();
        const row = (await db.query('select * from auth.users where email=$1', [input.email])).rows[0];
        const expected = row?.password_hash ?? await missingHash;
        const actual = await hash(input.password, Buffer.from(expected.split(':')[1], 'hex'));
        if (!row || !safeEqual(Buffer.from(actual), Buffer.from(expected))) return invalid();
        const sessionId = randomUUID();
        const refresh = randomBytes(32).toString('base64url');
        await db.query('insert into auth.sessions(id,user_id,refresh_hash) values($1,$2,$3)', [sessionId,row.id,digest(refresh)]);
        return sessionResponse(row, sessionId, refresh);
      }
      if (grant === 'refresh_token' && typeof input.refresh_token === 'string' && input.refresh_token.length <= 128) {
        const refresh = randomBytes(32).toString('base64url');
        const { rows } = await db.query(`update auth.sessions s set refresh_hash=$2 from auth.users u
          where s.user_id=u.id and s.refresh_hash=$1 and s.expires_at>now() returning s.id as session_id,u.*`,[digest(input.refresh_token),digest(refresh)]);
        return rows[0] ? sessionResponse(rows[0],rows[0].session_id,refresh) : denied();
      }
      return invalid();
    }
    if (path === '/user' && claims && (method === 'GET' || method === 'PUT')) {
      if (method === 'PUT') {
        const input = await req.json();
        if (!validPassword(input.password)) return invalid();
        await db.transaction(async (tx) => {
          await tx.query('update auth.users set password_hash=$2 where id=$1', [claims.sub,await hash(input.password)]);
          await tx.query('delete from auth.sessions where user_id=$1 and id<>$2',[claims.sub,claims.session_id]);
        });
      }
      const user = (await db.query('select * from auth.users where id=$1',[claims.sub])).rows[0];
      return user ? Response.json(publicUser(user)) : denied();
    }
    if (path === '/logout' && claims && method === 'POST') {
      const global = new URL(req.url).searchParams.get('scope') === 'global';
      await db.query(global ? 'delete from auth.sessions where user_id=$1' : 'delete from auth.sessions where id=$1',
        [global ? claims.sub : claims.session_id]);
      return new Response(null,{status:204});
    }
    if (path === '/admin/users' && role === 'service_role' && method === 'POST') {
      const row = await create(await req.json());
      return row ? Response.json(publicUser(row)) : invalid();
    }
    if (role === 'service_role' && path.startsWith('/admin/users/') && method === 'GET') {
      const { rows } = await db.query('select * from auth.users where id=$1',[path.slice('/admin/users/'.length)]);
      return rows[0] ? Response.json({ user: publicUser(rows[0]) }) : new Response(null,{status:404});
    }
    if (role === 'service_role' && path.startsWith('/admin/users/') && method === 'PUT') {
      const input = await req.json();
      if (!validPassword(input.password)) return invalid();
      const identity = path.slice('/admin/users/'.length);
      const { rows } = await db.query('update auth.users set password_hash=$2 where id=$1 returning *',
        [identity, await hash(input.password)]);
      if (!rows[0]) return new Response(null, { status: 404 });
      await db.query('delete from auth.sessions where user_id=$1', [identity]);
      return Response.json(publicUser(rows[0]));
    }
    if (role === 'service_role' && path.startsWith('/admin/users/') && method === 'DELETE') {
      await db.query('delete from auth.users where id=$1',[path.slice('/admin/users/'.length)]);
      return Response.json({});
    }
    return denied();
  }

  async function recover(email, password) {
    if (!validPassword(password)) throw new Error('Invalid replacement password');
    await db.transaction(async (tx) => {
      const { rows } = await tx.query('update auth.users set password_hash=$2 where email=$1 returning id',
        [email, await hash(password)]);
      if (!rows.length) throw new Error('Local account was not found');
      await tx.query('delete from auth.sessions where user_id=$1', [rows[0].id]);
    });
  }
  return { request, verify, seedAdmins, recover };
}
