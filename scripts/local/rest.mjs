const identifier = (value) => {
  if (!/^[a-z][a-z0-9_]*$/.test(value)) throw new Error('Invalid identifier');
  return `"${value}"`;
};
const tables = new Set(['site_branding','site_contacts','account_roles','admin_audit_logs','account_recovery_codes','mandis','mandi_rates',
  'mandi_photo_cleanup','seed_listings','farmer_profiles','crop_aliases','shops','shop_products','reports','reviews',
  'favourites','marketplace_views','marketplace_photos','mp_districts']);
const tableFunctions = new Set(['search_seed_farmers','search_seed_listings','search_shops','marketplace_rating_summary','admin_accounts']);
const scalarFunctions = new Set(['account_is_suspended','admin_password_pending','is_admin','admin_stats','read_shop_owner',
  'expire_mandi_rates','record_marketplace_view','admin_moderate','admin_save_branding','admin_save_contacts',
  'provision_password_account','finish_admin_password_change','take_password_attempt','claim_account_recovery',
  'finish_account_recovery','revoke_account_sessions','admin_record_account_deletion']);

const relations = {
  favourites: { farmer_profiles: 'farmer_id', seed_listings: 'seed_id', shops: 'shop_id' },
  mandi_rates: { mandis: 'mandi_id' },
};

function columns(select, table, alias) {
  if (!select || select === '*') return alias + '.*';
  return select.match(/[^,()]+(?:\([^()]*\))?/g).map((part) => {
    const embed = /^([a-z_]+)(!inner)?\(([a-z_,]+)\)$/.exec(part);
    if (!embed) return `${alias}.${identifier(part)}`;
    const [, target, , fields] = embed;
    const foreign = relations[table]?.[target];
    if (!foreign) throw new Error('Unsupported relationship');
    return `(select row_to_json(r) from (select ${columns(fields, target, 'nested')} from public.${identifier(target)} nested where nested.id=${alias}.${identifier(foreign)}) r) as ${identifier(target)}`;
  }).join(',');
}

function returnRows(req, rows) {
  const accept = req.headers.get('accept') ?? '';
  if (accept.includes('application/vnd.pgrst.object+json')) {
    if (rows.length !== 1) return Response.json({ code: 'PGRST116', details: `The result contains ${rows.length} rows`, message: 'Expected one row' }, {status:406});
    return Response.json(rows[0]);
  }
  return Response.json(rows);
}

function sqlValue(value) {
  if (Array.isArray(value)) return `{${value.map((entry) => {
    if (typeof entry !== 'string' || !/^[a-f\d-]{36}$/i.test(entry)) throw new Error('Invalid UUID array');
    return entry;
  }).join(',')}}`;
  return value !== null && typeof value === 'object' ? JSON.stringify(value) : value;
}

export async function rest(req, tx, path) {
  const url = new URL(req.url);
  const method = req.method;
  if (path.startsWith('/rpc/') && method === 'POST') {
    const fn = path.slice(5);
    const set = tableFunctions.has(fn);
    if (!set && !scalarFunctions.has(fn)) return new Response(null,{status:404});
    const args = Object.entries(await req.json());
    const placeholders = args.map(([key], index) => `${identifier(key)} => $${index+1}`).join(',');
    const invocation = `public.${identifier(fn)}(${placeholders})`;
    const { rows } = await tx.query(set ? `select * from ${invocation}` : `select ${invocation} as value`, args.map(([,val])=>sqlValue(val)));
    return set ? returnRows(req, rows) : Response.json(rows[0]?.value ?? null);
  }

  const table = path.slice(1);
  if (!tables.has(table)) return new Response(null,{status:404});
  const qualified = `public.${identifier(table)}`;
  const select = url.searchParams.get('select');
  const params = [];
  const bind = (value) => { params.push(sqlValue(value)); return `$${params.length}`; };
  const representing = (req.headers.get('prefer') ?? '').includes('return=representation');
  const values = method === 'POST' || method === 'PATCH' ? Object.entries(await req.json()) : [];
  let sql;
  if (method === 'GET') sql = `select ${columns(select,table,'t')} from ${qualified} t`;
  else if (method === 'PATCH') sql = `update ${qualified} t set ${values.map(([key,val])=>`${identifier(key)}=${bind(val)}`).join(',')}`;
  else if (method === 'DELETE') sql = `delete from ${qualified} t`;
  else if (method === 'POST') {
    sql = `insert into ${qualified} as t (${values.map(([key])=>identifier(key)).join(',')}) values (${values.map(([,val])=>bind(val)).join(',')})`;
    if ((req.headers.get('prefer') ?? '').includes('resolution=merge-duplicates')) {
      const conflict = url.searchParams.get('on_conflict') ?? 'id';
      sql += ` on conflict (${identifier(conflict)}) do update set ${values.filter(([key])=>key!==conflict).map(([key])=>`${identifier(key)}=excluded.${identifier(key)}`).join(',')}`;
    }
  } else return new Response(null,{status:405});

  if (method !== 'POST') {
    const filters = [];
    for (const [key, value] of url.searchParams) {
      if (['select','order','limit','offset','on_conflict'].includes(key)) continue;
      const dot = value.indexOf('.');
      const op = value.slice(0, dot);
      const operand = value.slice(dot + 1);
      const entries = key.split('.');
      const name = identifier(entries.at(-1));
      const field = entries.at(-1);
      const sourceTable = entries.length === 1 ? table : entries[0];
      const boolean = ['active','visible','in_stock','display_owner','contact_consent'].includes(field)
        || (field === 'id' && ['site_contacts','site_branding'].includes(sourceTable));
      const filter = (alias) => {
        if (op === 'in' && operand.startsWith('(') && operand.endsWith(')')) {
          const list = operand.slice(1,-1).split(',').filter(Boolean);
          return list.length ? `${alias}.${name} in (${list.map(bind).join(',')})` : 'false';
        }
        const symbol = { eq:'=',gte:'>=',lte:'<=',gt:'>',lt:'<' }[op];
        if (!symbol) throw new Error('Unsupported filter');
        return `${alias}.${name} ${symbol} ${bind(boolean && (operand === 'true' || operand === 'false') ? operand === 'true' : operand)}`;
      };
      if (entries.length === 1) filters.push(filter('t'));
      else {
        const target = entries[0];
        const foreignKey = relations[table]?.[target];
        if (!foreignKey || entries.length !== 2) throw new Error('Unsupported relationship filter');
        filters.push(`exists(select 1 from public.${identifier(target)} r where r.id=t.${identifier(foreignKey)} and ${filter('r')})`);
      }
    }
    if (filters.length) sql += ' where ' + filters.join(' and ');
    if (method === 'GET') {
      const order = url.searchParams.get('order');
      if (order) sql += ' order by ' + order.split(',').map((entry) => {
        const [field, direction] = entry.split('.');
        return `t.${identifier(field)} ${direction === 'desc' ? 'desc' : 'asc'}`;
      }).join(',');
      const limit = Math.min(1000, Number(url.searchParams.get('limit') ?? 1000));
      const offset = Number(url.searchParams.get('offset') ?? 0);
      if (!Number.isSafeInteger(limit) || !Number.isSafeInteger(offset) || limit < 0 || offset < 0) throw new Error('Invalid pagination');
      sql += ` limit ${limit} offset ${offset}`;
    }
  }
  if (method !== 'GET' && representing) sql += ` returning ${columns(select,table,'t')}`;
  const { rows } = await tx.query(sql,params);
  return method === 'GET' || representing ? returnRows(req, rows) : new Response(null,{status:204});
}

export async function storage(req, tx, path) {
  const [, resource, ...rest] = path.split('/');
  const parts = resource === 'authenticated' ? rest : [resource, ...rest];
  const [bucket, ...segments] = parts;
  const name = segments.join('/');
  const validName = (value) => typeof value === 'string' && /^(?:[a-f0-9-]{36}\/)?[a-f0-9-]{36}\.(jpg|png|webp)$/.test(value);
  if (req.method === 'DELETE' && !name) {
    const { prefixes } = await req.json();
    if (!Array.isArray(prefixes) || prefixes.length > 100 || !prefixes.every(validName)) return new Response(null,{status:400});
    const { rows } = await tx.query('delete from storage.objects where bucket_id=$1 and name=any($2::text[]) returning name',
      [bucket,`{${prefixes.join(',')}}`]);
    return Response.json(rows);
  }
  if (!validName(name)) return new Response(null,{status:400});
  if (req.method === 'GET') {
    const { rows } = await tx.query('select contents,mime from storage.objects where bucket_id=$1 and name=$2',[bucket,name]);
    return rows[0] ? new Response(rows[0].contents,{headers:{'Content-Type':rows[0].mime}}) : new Response(null,{status:404});
  }
  if (req.method === 'POST') {
    const form = await req.formData();
    const file = [...form.values()].find((entry) => entry instanceof File);
    if (!file || file.size > 5*1024*1024 || !['image/jpeg','image/png','image/webp'].includes(file.type)) return new Response(null,{status:400});
    await tx.query('insert into storage.objects(bucket_id,name,mime,contents) values($1,$2,$3,$4)',
      [bucket,name,file.type,new Uint8Array(await file.arrayBuffer())]);
    return Response.json({ Key: `${bucket}/${name}` });
  }
  return new Response(null,{status:405});
}
