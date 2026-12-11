import { db } from '../lib/platform.js';
export const access = 'user';
export const methods=['GET','POST'];
const slugify=s=>String(s||'').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,60)||'community';
async function isAdmin(cid,uid){const r=await db.query("SELECT role FROM community_admins WHERE community_id=$1 AND user_id=$2",[cid,uid]);return r.rows[0]?.role||null;}
async function isSuperAdmin(uid){const r=await db.query('SELECT id FROM platform_super_admins WHERE user_id=$1',[uid]);return r.rowCount>0;}
export default async function(req,res){
 const uid=req.user.id;
 if(req.method==='GET'){
  const [mine,discover,admin,superAdmin]=await Promise.all([
   db.query(`SELECT c.*,m.member_type,m.member_status FROM community_memberships m JOIN communities c ON c.id=m.community_id WHERE m.user_id=$1 ORDER BY c.name`,[uid]),
   db.query(`SELECT c.id,c.name,c.slug,c.institution_type,c.description,c.website,c.domain,(SELECT count(*)::int FROM community_memberships m WHERE m.community_id=c.id) AS member_count FROM communities c ORDER BY c.name LIMIT 100`),
   db.query(`SELECT c.id,c.name,c.slug,c.description,c.subscription_status,c.subscription_plan,c.subscription_expires_at,a.role FROM community_admins a JOIN communities c ON c.id=a.community_id WHERE a.user_id=$1 ORDER BY c.name`,[uid]),
   isSuperAdmin(uid)
  ]);
  const groups=await db.query(`SELECT g.*,gm.user_id AS joined,c.name AS community_name,ca.role AS admin_role FROM community_groups g JOIN communities c ON c.id=g.community_id LEFT JOIN group_memberships gm ON gm.group_id=g.id AND gm.user_id=$1 LEFT JOIN community_admins ca ON ca.community_id=g.community_id AND ca.user_id=$1 ORDER BY g.community_id,g.name`,[uid]);
  return res.json({memberships:mine.rows,communities:discover.rows,admin_communities:admin.rows,groups:groups.rows,is_super_admin:superAdmin});
 }
 const b=req.body||{},action=String(b.action||'');
 if(action==='edit_community'){
  const cid=Number(b.community_id),role=await isAdmin(cid,uid),superAdmin=await isSuperAdmin(uid);
  if(!role&&!superAdmin)return res.status(403).json({error:'Institution administrator or OrgConnect Super Admin access required.'});
  const name=String(b.name||'').trim();if(name.length<3)return res.status(400).json({error:'Community name must contain at least 3 characters.'});
  const institutionType=String(b.institution_type||'college').trim().slice(0,80)||'college';
  const r=await db.query('UPDATE communities SET name=$1,description=$2,website=$3,domain=$4,institution_type=$5,updated_at=now() WHERE id=$6 RETURNING id,name,description,website,domain,institution_type',[name,String(b.description||'').slice(0,3000),String(b.website||'').slice(0,500),String(b.domain||'').slice(0,180),institutionType,cid]);
  if(!r.rowCount)return res.status(404).json({error:'Community not found.'});return res.json({community:r.rows[0]});
 }
 if(action==='edit_group'){
  const gid=Number(b.group_id),g=await db.query('SELECT community_id FROM community_groups WHERE id=$1',[gid]);if(!g.rowCount)return res.status(404).json({error:'Group not found.'});
  const role=await isAdmin(g.rows[0].community_id,uid),superAdmin=await isSuperAdmin(uid);
  if(!role&&!superAdmin)return res.status(403).json({error:'Institution administrator or OrgConnect Super Admin access required.'});
  const name=String(b.name||'').trim();if(!name)return res.status(400).json({error:'Group name is required.'});
  const groupType=String(b.group_type||'cohort').trim().slice(0,80)||'cohort';
  const r=await db.query('UPDATE community_groups SET name=$1,description=$2,group_type=$3 WHERE id=$4 RETURNING *',[name.slice(0,100),String(b.description||'').slice(0,2000),groupType,gid]);
  return res.json({group:r.rows[0]});
 }
 if(action==='create_community'){
  const name=String(b.name||'').trim();if(name.length<3)return res.status(400).json({error:'Enter an institution name.'});
  const slug=slugify(b.slug||name)+'-'+Math.random().toString(36).slice(2,6);
  const c=await db.query(`INSERT INTO communities(name,slug,institution_type,description,website,domain,created_by) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING *`,[name,slug,String(b.institution_type||'college'),String(b.description||'').slice(0,3000),String(b.website||'').slice(0,500),String(b.domain||'').slice(0,180),uid]);
  await db.query("INSERT INTO community_admins(community_id,user_id,role) VALUES($1,$2,'owner')",[c.rows[0].id,uid]);
  await db.query("INSERT INTO community_memberships(community_id,user_id,member_type) VALUES($1,$2,'faculty')",[c.rows[0].id,uid]);
  await db.query("INSERT INTO notifications(user_id,notification_type,title,body) VALUES($1,'community_created','Community created',$2)",[uid,name+' is now on OrgConnect.']);
  return res.status(201).json({community:c.rows[0]});
 }
 if(action==='join_community'){
  const cid=Number(b.community_id);if(!Number.isInteger(cid))return res.status(400).json({error:'Select a community.'});
  const c=await db.query('SELECT id FROM communities WHERE id=$1',[cid]);if(!c.rowCount)return res.status(404).json({error:'Community not found.'});
  await db.query("INSERT INTO community_memberships(community_id,user_id,member_type) VALUES($1,$2,$3) ON CONFLICT(community_id,user_id) DO NOTHING",[cid,uid,String(b.member_type||'student').slice(0,30)]);
  return res.json({ok:true});
 }
 if(action==='create_group'){
  const cid=Number(b.community_id),name=String(b.name||'').trim();if(!Number.isInteger(cid)||!name)return res.status(400).json({error:'Community and group name are required.'});
  if(!(await isAdmin(cid,uid)))return res.status(403).json({error:'Only community administrators can create groups.'});
  const g=await db.query('INSERT INTO community_groups(community_id,name,description,group_type,created_by) VALUES($1,$2,$3,$4,$5) RETURNING *',[cid,name.slice(0,100),String(b.description||'').slice(0,1000),String(b.group_type||'cohort'),uid]);
  return res.status(201).json({group:g.rows[0]});
 }
 if(action==='join_group'){
  const gid=Number(b.group_id);const g=await db.query('SELECT community_id FROM community_groups WHERE id=$1',[gid]);if(!g.rowCount)return res.status(404).json({error:'Group not found.'});
  const m=await db.query('SELECT id FROM community_memberships WHERE community_id=$1 AND user_id=$2',[g.rows[0].community_id,uid]);if(!m.rowCount)return res.status(403).json({error:'Join the institution community first.'});
  await db.query('INSERT INTO group_memberships(group_id,user_id,added_by) VALUES($1,$2,$3) ON CONFLICT(group_id,user_id) DO NOTHING',[gid,uid,uid]);return res.json({ok:true});
 }
 if(action==='add_admin'){
  const cid=Number(b.community_id),target=String(b.user_id||'');if(!(await isAdmin(cid,uid)))return res.status(403).json({error:'Only a community owner or administrator can add administrators.'});
  const owner=await isAdmin(cid,uid);if(owner!=='owner')return res.status(403).json({error:'Only the community owner can appoint administrators.'});
  const exists=await db.query('SELECT id FROM community_memberships WHERE community_id=$1 AND user_id=$2',[cid,target]);if(!exists.rowCount)return res.status(400).json({error:'The person must be a community member first.'});
  await db.query("INSERT INTO community_admins(community_id,user_id,role) VALUES($1,$2,'admin') ON CONFLICT(community_id,user_id) DO NOTHING",[cid,target]);return res.json({ok:true});
 }
 if(action==='appoint_admin'){
  const cid=Number(b.community_id),email=String(b.email||'').trim().toLowerCase();
  const role=await isAdmin(cid,uid);if(role!=='owner')return res.status(403).json({error:'Only the community owner can appoint sub-admins.'});
  const target=await db.query('SELECT id FROM users WHERE lower(email)=lower($1)',[email]);if(!target.rowCount)return res.status(404).json({error:'No OrgConnect user found with that email.'});
  const member=await db.query('SELECT id FROM community_memberships WHERE community_id=$1 AND user_id=$2',[cid,target.rows[0].id]);if(!member.rowCount)return res.status(400).json({error:'The user must join this community before appointment.'});
  await db.query("INSERT INTO community_admins(community_id,user_id,role) VALUES($1,$2,'admin') ON CONFLICT(community_id,user_id) DO NOTHING",[cid,target.rows[0].id]);
  return res.json({ok:true});
 }
 if(action==='request_subscription'){
  const cid=Number(b.community_id);if(!(await isAdmin(cid,uid)))return res.status(403).json({error:'Community administrator access required.'});
  await db.query("UPDATE communities SET subscription_status='pending',updated_at=now() WHERE id=$1",[cid]);return res.json({ok:true,status:'pending'});
 }
 return res.status(400).json({error:'Unsupported community action.'});
}