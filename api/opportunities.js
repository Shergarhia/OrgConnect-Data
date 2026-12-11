import { db } from '../lib/platform.js';
export const access = 'user';
export const methods = ['GET','POST'];
export default async function(req,res) {
  if(req.method==='GET') {
    const r=await db.query(`SELECT o.id,o.user_id,o.title,o.organization,o.category,o.description,o.location,o.deadline,o.application_url,o.created_at,
      COALESCE(p.full_name,'OrgConnect Member') AS author_name,COALESCE(p.institution,'') AS institution
      FROM opportunities o LEFT JOIN profiles p ON p.user_id=o.user_id AND p.profile_visibility='public' ORDER BY o.created_at DESC LIMIT 80`);
    return res.json({opportunities:r.rows});
  }
  const b=req.body||{},title=String(b.title||'').trim(),org=String(b.organization||'').trim();
  if(!title||!org)return res.status(400).json({error:'Title and organization are required.'});
  const url=String(b.application_url||'').trim();
  if(url && !/^https:\/\//i.test(url))return res.status(400).json({error:'Application URL must start with https://'});
  const deadline=b.deadline?String(b.deadline).slice(0,10):null;
  const r=await db.query('INSERT INTO opportunities (user_id,title,organization,category,description,location,deadline,application_url) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id,created_at',[req.user.id,title.slice(0,220),org.slice(0,180),String(b.category||'Internship').slice(0,80),String(b.description||'').slice(0,4000),String(b.location||'').slice(0,150),deadline,url.slice(0,800)]);
  return res.status(201).json({opportunity:r.rows[0]});
}