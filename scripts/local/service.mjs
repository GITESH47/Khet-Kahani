import { createServer } from 'node:http';
import { timingSafeEqual } from 'node:crypto';
import { openDatabase, withRole } from './database.mjs';
import { makeAuth } from './auth.mjs';
import { rest, storage } from './rest.mjs';

const matches = (value, expected) => {
  const one = Buffer.from(value ?? '');
  const two = Buffer.from(expected);
  return one.length === two.length && timingSafeEqual(one, two);
};

export async function startService(directory, settings, port, credentials) {
  let db, auth;
  const origin = `http://127.0.0.1:${port}`;
  const server = createServer(async (incoming, outgoing) => {
    let result;
    try {
      if (!matches(incoming.headers['x-khet-local-gateway'], settings.gateway)) {
        result = new Response(null,{status:403});
      } else if (!db || !auth) result = new Response(null,{status:503});
      else {
        const input = [];
        let size = 0;
        for await (const chunk of incoming) {
          size += chunk.length;
          if (size > 8 * 1024 * 1024) throw new Error('Request is too large');
          input.push(chunk);
        }
        const url = new URL(incoming.url, origin);
        const req = new Request(url, {
          method: incoming.method, headers: incoming.headers,
          ...(size ? { body: Buffer.concat(input) } : {}),
        });
        const bearer = req.headers.get('authorization')?.replace(/^Bearer /i, '');
        const privileged = matches(bearer, settings.secret);
        const claims = privileged ? null : await auth.verify(bearer);
        const role = privileged ? 'service_role' : claims ? 'authenticated' : 'anon';
        if (url.pathname.startsWith('/auth/v1/')) result = await auth.request(req,url.pathname.slice(8),role,claims);
        else if (url.pathname.startsWith('/rest/v1/')) result = await withRole(db,role,claims,(tx)=>rest(req,tx,url.pathname.slice(8)));
        else if (url.pathname.startsWith('/storage/v1/object/')) result = await withRole(db,role,claims,(tx)=>storage(req,tx,url.pathname.slice(18)));
        else if (url.pathname === '/local/recover' && req.method === 'POST' && privileged) {
          const { email, password } = await req.json();
          await auth.recover(email,password);
          result = Response.json({ recovered:true });
        } else result = new Response(null,{status:404});
      }
    } catch (error) {
      const status = error.code === '42501' ? 403 : error.code === '23505' ? 409 : 400;
      if (!['42501','23505','23514'].includes(error.code)) console.error('[Local database]',error.code ?? '',error.message);
      result = Response.json({code:error.code ?? 'invalid_request',message:'Local request rejected'}, {status});
    }
    outgoing.writeHead(result.status,Object.fromEntries(result.headers));
    outgoing.end(Buffer.from(await result.arrayBuffer()));
  });
  await new Promise((resolve,reject) => {
    server.once('error', reject);
    server.listen(port,'127.0.0.1',resolve);
  });
  try {
    db = await openDatabase(directory);
    auth = makeAuth(db,{...settings,issuer:`${origin}/auth/v1`});
    await auth.seedAdmins(credentials);
  } catch (error) {
    server.close();
    await db?.close();
    throw error;
  }
  return async () => {
    await new Promise((resolve)=>server.close(resolve));
    await db.close();
  };
}
