import { db } from '../lib/platform.js';
export const access='user';
export const methods=['GET','POST'];
export default async function(req,res) {
  const uid=req.user.id;
  if(req.method==='GET') {
    const term=String(req.query.q||'').trim().slice(0,100);
    const like='%'+term+'%';
    const r=await db.query(`SELECT p.user_id,p.full_name,p.headline,p.institution,p.department,p.designation,p.location,p.avatar_url,p.skills,p.research_interests,
      COALESCE(c.status,'none') AS connection_status
      FROM profiles p LEFT JOIN connections c ON
      ((c.requester_id=$1 AND c.recipient_id=p.user_id) OR (c.requester_id=p.user_id AND c.recipient_id=$1))
      WHERE p.user_id<>$1 AND p.profile_visibility='public'
      AND ($2='' OR p.full_name ILIKE $3 OR p.headline ILIKE $3 OR p.institution ILIKE $3 OR p.department ILIKE $3 OR p.designation ILIKE $3 OR array_to_string(p.skills,' ') ILIKE $3 OR array_to_string(p.research_interests,' ') ILIKE $3)
      ORDER BY p.full_name LIMIT 60`,[uid,term,like]);
    return res.json({people:r.rows});
  }
  const b=req.body||{}, other=String(b.user_id||'');
  if(!other||other===uid)return res.status(400).json({error:'Choose another member.'});
  if(b.action==='connect') {
    const existing=await db.query('SELECT id,status FROM connections WHERE requester_id=$1 AND recipient_id=$2',[uid,other]);
    if(existing.rows.length) return res.status(409).json({error:'A request already exists.'});
    const reverse=await db.query("SELECT id,status FROM connections WHERE requester_id=$1 AND recipient_id=$2 AND status='pending'",[other,uid]);
    if(reverse.rows.length) {
      await db.query("UPDATE connections SET status='accepted',updated_at=now() WHERE id=$1",[reverse.rows[0].id]);
      return res.json({status:'accepted'});
    }
    await db.query("INSERT INTO connections (requester_id,recipient_id,status) VALUES ($1,$2,'pending')",[uid,other]);
    return res.status(201).json({status:'pending'});
  }
  if(b.action==='accept') {
    const r=await db.query("UPDATE connections SET status='accepted',updated_at=now() WHERE requester_id=$1 AND recipient_id=$2 AND status='pending' RETURNING id",[other,uid]);
    return r.rowCount?res.json({status:'accepted'}):res.status(404).json({error:'No pending request found.'});
  }
  return res.status(400).json({error:'Unsupported action.'});
}