import { db } from '../lib/platform.js';
export const access='user';
export const methods=['GET','POST'];
export default async function(req,res) {
  const uid=req.user.id;
  if(req.method==='GET') {
    const [incoming,outgoing,connected]=await Promise.all([
      db.query(`SELECT c.id,c.created_at,p.user_id,p.full_name,p.headline,p.institution,p.avatar_url
        FROM connections c JOIN profiles p ON p.user_id=c.requester_id
        WHERE c.recipient_id=$1 AND c.status='pending' ORDER BY c.created_at DESC`,[uid]),
      db.query(`SELECT c.id,c.created_at,p.user_id,p.full_name,p.headline,p.institution,p.avatar_url
        FROM connections c JOIN profiles p ON p.user_id=c.recipient_id
        WHERE c.requester_id=$1 AND c.status='pending' ORDER BY c.created_at DESC`,[uid]),
      db.query(`SELECT c.id,c.created_at,
        CASE WHEN c.requester_id=$1 THEN p2.user_id ELSE p1.user_id END AS user_id,
        CASE WHEN c.requester_id=$1 THEN p2.full_name ELSE p1.full_name END AS full_name,
        CASE WHEN c.requester_id=$1 THEN p2.headline ELSE p1.headline END AS headline,
        CASE WHEN c.requester_id=$1 THEN p2.institution ELSE p1.institution END AS institution,
        CASE WHEN c.requester_id=$1 THEN p2.avatar_url ELSE p1.avatar_url END AS avatar_url
        FROM connections c
        JOIN profiles p1 ON p1.user_id=c.requester_id
        JOIN profiles p2 ON p2.user_id=c.recipient_id
        WHERE (c.requester_id=$1 OR c.recipient_id=$1) AND c.status='accepted'
        ORDER BY c.created_at DESC LIMIT 80`,[uid])
    ]);
    return res.json({incoming:incoming.rows,outgoing:outgoing.rows,connections:connected.rows});
  }
  const b=req.body||{},id=Number(b.id);
  if(b.action==='accept'&&Number.isInteger(id)&&id>0) {
    const r=await db.query("UPDATE connections SET status='accepted',updated_at=now() WHERE id=$1 AND recipient_id=$2 AND status='pending' RETURNING id",[id,uid]);
    return r.rowCount?res.json({ok:true}):res.status(404).json({error:'Request not found.'});
  }
  if(b.action==='reject'&&Number.isInteger(id)&&id>0) {
    const r=await db.query("DELETE FROM connections WHERE id=$1 AND recipient_id=$2 AND status='pending' RETURNING id",[id,uid]);
    return r.rowCount?res.json({ok:true}):res.status(404).json({error:'Request not found.'});
  }
  return res.status(400).json({error:'Unsupported network action.'});
}