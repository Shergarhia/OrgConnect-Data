import { db } from 'hatchable';
export const access = 'user';
export const methods = ['GET','POST','DELETE'];
export default async function(req,res) {
  const uid=req.user.id;
  if(req.method==='GET') {
    const r=await db.query('SELECT id,item_type,title,details,verification_status,visibility,created_at FROM academic_items WHERE user_id=$1 ORDER BY created_at DESC',[uid]);
    return res.json({items:r.rows});
  }
  if(req.method==='DELETE') {
    const id=Number((req.body||{}).id);
    if(!Number.isInteger(id)||id<1)return res.status(400).json({error:'Invalid record.'});
    const r=await db.query('DELETE FROM academic_items WHERE id=$1 AND user_id=$2 RETURNING id',[id,uid]);
    return r.rowCount ? res.json({ok:true}) : res.status(404).json({error:'Record not found.'});
  }
  const b=req.body||{}, type=String(b.item_type||'').trim().toLowerCase(), title=String(b.title||'').trim();
  const allowed=['publication','patent','book','project','certification','fdp','workshop','award','consultancy','responsibility','conference','membership','internship','achievement'];
  if(!allowed.includes(type))return res.status(400).json({error:'Choose a valid portfolio category.'});
  if(!title)return res.status(400).json({error:'Title is required.'});
  if(title.length>240)return res.status(400).json({error:'Title is too long.'});
  const details=(b.details&&typeof b.details==='object'&&!Array.isArray(b.details))?b.details:{};
  const safe={};
  for(const [k,v] of Object.entries(details).slice(0,30)) safe[String(k).slice(0,60)]=String(v??'').slice(0,2000);
  const visibility=['public','connections','private'].includes(b.visibility)?b.visibility:'public';
  const r=await db.query('INSERT INTO academic_items (user_id,item_type,title,details,verification_status,visibility) VALUES ($1,$2,$3,$4::jsonb,$5,$6) RETURNING id,item_type,title,details,verification_status,visibility,created_at',[uid,type,title,JSON.stringify(safe),'self_declared',visibility]);
  return res.status(201).json({item:r.rows[0]});
}