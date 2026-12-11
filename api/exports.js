import { db } from '../lib/platform.js';
export const access = 'user';
export const methods=['GET'];
function csv(v){const s=String(v??'');return '"'+s.replace(/"/g,'""')+'"';}
export default async function(req,res){
 const uid=req.user.id,cid=Number(req.query.community_id),format=String(req.query.format||'csv');
 if(req.query.scope==='community'){
  if(!Number.isInteger(cid))return res.status(400).json({error:'Community is required.'});
  const a=await db.query("SELECT role FROM community_admins WHERE community_id=$1 AND user_id=$2",[cid,uid]);
  if(!a.rowCount)return res.status(403).json({error:'Community administrator access required.'});
  const c=await db.query("SELECT name,subscription_status,subscription_expires_at FROM communities WHERE id=$1",[cid]);
  if(!c.rowCount)return res.status(404).json({error:'Community not found.'});
  if(c.rows[0].subscription_status!=='active'||(c.rows[0].subscription_expires_at&&new Date(c.rows[0].subscription_expires_at)<new Date()))return res.status(402).json({error:'CSV export requires an active institutional subscription. Request a subscription from the community dashboard.'});
  const r=await db.query(`SELECT u.email,p.full_name,p.account_type,p.headline,p.institution,p.department,p.designation,p.location,p.skills,p.research_interests,m.member_type,m.member_status,m.joined_at
   FROM community_memberships m LEFT JOIN profiles p ON p.user_id=m.user_id LEFT JOIN users u ON u.id=m.user_id
   WHERE m.community_id=$1 ORDER BY p.full_name`,[cid]);
  const headers=['Email','Full Name','Account Type','Headline','Institution','Department','Designation','Location','Skills','Research Interests','Member Type','Member Status','Joined At'];
  const lines=[headers.map(csv).join(','),...r.rows.map(x=>[x.email,x.full_name,x.account_type,x.headline,x.institution,x.department,x.designation,x.location,(x.skills||[]).join('; '),(x.research_interests||[]).join('; '),x.member_type,x.member_status,x.joined_at].map(csv).join(','))];
  return res.json({filename:'orgconnect-community-'+cid+'.csv',content:lines.join('\r\n'),count:r.rowCount});
 }
 const p=await db.query('SELECT * FROM profiles WHERE user_id=$1',[uid]);if(!p.rowCount)return res.status(404).json({error:'Create your profile first.'});
 const items=await db.query("SELECT item_type,title,details,verification_status,visibility,created_at FROM academic_items WHERE user_id=$1 AND ($2='all' OR item_type=$2) ORDER BY created_at DESC",[uid,String(req.query.type||'all')]);
 return res.json({profile:p.rows[0],items:items.rows,format,filename:'orgconnect-academic-portfolio.json'});
}