import { db, storage } from '../lib/platform.js';
export const access = 'user';
export const methods = ['GET','POST'];
const deadlineCategories=['Internships','Job Opportunities','Conferences','Seminars','FDPs and Workshops','Events'];
function categoryNeedsDeadline(category){return deadlineCategories.includes(String(category||''))}
function validDate(value){if(!value)return null;const s=String(value).trim();if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;const d=new Date(s+'T00:00:00Z');return !Number.isNaN(d.getTime())&&d.toISOString().slice(0,10)===s?s:false}
const validAudience=['anyone','connections','community'];
const validComments=['anyone','connections','off'];
async function canSeePost(post,uid){
 if(post.user_id===uid||post.audience==='anyone')return true;
 if(post.audience==='connections'){
  const c=await db.query("SELECT id FROM connections WHERE status='accepted' AND ((requester_id=$1 AND recipient_id=$2) OR (requester_id=$2 AND recipient_id=$1))",[post.user_id,uid]);return c.rowCount>0;
 }
 if(post.audience==='community'&&post.community_id){
  const m=await db.query("SELECT id FROM community_memberships WHERE community_id=$1 AND user_id=$2 AND member_status='active'",[post.community_id,uid]);return m.rowCount>0;
 }
 return false;
}
async function isConnected(a,b){
 const r=await db.query("SELECT id FROM connections WHERE status='accepted' AND ((requester_id=$1 AND recipient_id=$2) OR (requester_id=$2 AND recipient_id=$1))",[a,b]);return r.rowCount>0;
}
export default async function(req,res) {
 const uid=req.user.id;
 if(req.method==='GET'){
  const r=await db.query(`SELECT p.id,p.user_id,p.body,p.category,p.attachment_url,p.last_date,p.created_at,p.audience,p.comment_policy,p.community_id,p.original_post_id,
   (p.user_id=$1) AS is_mine,
   COALESCE(pr.full_name,CASE WHEN p.user_id='demo-professor' THEN 'Dr. Aditi Sharma' ELSE 'OrgConnect Member' END) AS author_name,
   COALESCE(pr.headline,CASE WHEN p.user_id='demo-professor' THEN 'Associate Professor | AI & Data Science' ELSE 'Student · OrgConnect' END) AS author_headline,
   COALESCE(pr.institution,'') AS institution,pc.name AS community_name,
   CASE WHEN EXISTS(SELECT 1 FROM uploads u WHERE u.user_id=p.user_id AND u.document_type='profile_photo') THEN '/api/profile-photo?user_id='||p.user_id ELSE COALESCE(pr.avatar_url,'') END AS avatar_url,
   (SELECT count(*)::int FROM post_likes l WHERE l.post_id=p.id) AS likes_count,
   EXISTS(SELECT 1 FROM post_likes l WHERE l.post_id=p.id AND l.user_id=$1) AS liked,
   (SELECT count(*)::int FROM comments c WHERE c.post_id=p.id) AS comments_count,
   (SELECT count(*)::int FROM post_shares sh WHERE sh.post_id=p.id) AS shares_count,
   (p.comment_policy<>'off' AND (p.user_id=$1 OR p.comment_policy='anyone' OR (p.comment_policy='connections' AND EXISTS(SELECT 1 FROM connections cc WHERE cc.status='accepted' AND ((cc.requester_id=p.user_id AND cc.recipient_id=$1) OR (cc.requester_id=$1 AND cc.recipient_id=p.user_id)))))) AS can_comment,
   op.body AS original_body,op.id AS original_id,oc.name AS original_community_name,
   COALESCE(opr.full_name,'OrgConnect member') AS original_author_name,
   COALESCE(opr.headline,'') AS original_author_headline
   FROM posts p
   LEFT JOIN profiles pr ON pr.user_id=p.user_id AND (pr.profile_visibility='public' OR pr.user_id=$1)
   LEFT JOIN posts op ON op.id=p.original_post_id
   LEFT JOIN profiles opr ON opr.user_id=op.user_id AND (opr.profile_visibility='public' OR op.user_id=$1)
   LEFT JOIN communities oc ON oc.id=op.community_id
   LEFT JOIN communities pc ON pc.id=p.community_id
   WHERE p.user_id=$1 OR p.audience='anyone'
    OR (p.audience='connections' AND EXISTS(SELECT 1 FROM connections c WHERE c.status='accepted' AND ((c.requester_id=p.user_id AND c.recipient_id=$1) OR (c.requester_id=$1 AND c.recipient_id=p.user_id))))
    OR (p.audience='community' AND EXISTS(SELECT 1 FROM community_memberships m WHERE m.community_id=p.community_id AND m.user_id=$1 AND m.member_status='active'))
   ORDER BY p.created_at DESC,p.id DESC LIMIT 40`,[uid]);
  const photoUsers=[...new Set(r.rows.map(post=>post.user_id))];
  const photoUrls=new Map();
  for(const authorId of photoUsers){
   const photo=await db.query("SELECT storage_key FROM uploads WHERE user_id=$1 AND document_type='profile_photo' ORDER BY created_at DESC,id DESC LIMIT 1",[authorId]);
   if(photo.rowCount){try{photoUrls.set(authorId,await storage.url(photo.rows[0].storage_key))}catch(e){console.warn('Feed profile photo URL signing failed:',e.message)}}
  }
  for(const post of r.rows){
   if(photoUrls.has(post.user_id))post.avatar_url=photoUrls.get(post.user_id);
   if(post.original_id){const original=await db.query('SELECT * FROM posts WHERE id=$1',[post.original_id]);if(!original.rowCount||!(await canSeePost(original.rows[0],uid)))post.original_body=null;}
  }
  return res.json({posts:r.rows});
 }
 const b=req.body||{};
 if(b.action==='like'){
  const id=Number(b.post_id);if(!Number.isInteger(id)||id<1)return res.status(400).json({error:'Invalid post.'});
  const post=await db.query('SELECT * FROM posts WHERE id=$1',[id]);if(!post.rowCount||!(await canSeePost(post.rows[0],uid)))return res.status(404).json({error:'Post not found.'});
  const exists=await db.query('SELECT id FROM post_likes WHERE post_id=$1 AND user_id=$2',[id,uid]);
  if(exists.rows.length)await db.query('DELETE FROM post_likes WHERE post_id=$1 AND user_id=$2',[id,uid]);else await db.query('INSERT INTO post_likes (post_id,user_id) VALUES ($1,$2)',[id,uid]);
  const c=await db.query('SELECT count(*)::int AS total FROM post_likes WHERE post_id=$1',[id]);return res.json({liked:!exists.rows.length,likes_count:c.rows[0].total});
 }
 if(b.action==='comment'){
  const id=Number(b.post_id),body=String(b.body||'').trim();
  if(!Number.isInteger(id)||id<1||!body)return res.status(400).json({error:'A comment is required.'});
  if(body.length>2000)return res.status(400).json({error:'Comment is too long.'});
  const post=await db.query('SELECT * FROM posts WHERE id=$1',[id]);if(!post.rowCount||!(await canSeePost(post.rows[0],uid)))return res.status(404).json({error:'Post not found.'});
  const policy=post.rows[0].comment_policy||'anyone';
  if(policy==='off')return res.status(403).json({error:'Comments are turned off for this post.'});
  if(policy==='connections'&&post.rows[0].user_id!==uid&&!(await isConnected(post.rows[0].user_id,uid)))return res.status(403).json({error:'Only the author’s connections can comment on this post.'});
  const c=await db.query('INSERT INTO comments (post_id,user_id,body) VALUES ($1,$2,$3) RETURNING id,body,created_at',[id,uid,body]);return res.status(201).json({comment:c.rows[0]});
 }
 if(b.action==='record_share'){
  const id=Number(b.post_id),channel=String(b.channel||'');
  if(!Number.isInteger(id)||id<1||!['whatsapp','direct_message'].includes(channel))return res.status(400).json({error:'Invalid share request.'});
  const post=await db.query('SELECT * FROM posts WHERE id=$1',[id]);
  if(!post.rowCount||!(await canSeePost(post.rows[0],uid)))return res.status(404).json({error:'Post not found.'});
  const recipient=b.recipient_id?String(b.recipient_id):null;
  if(channel==='direct_message'){
   if(!recipient||recipient===uid||!(await isConnected(uid,recipient)))return res.status(403).json({error:'Choose an accepted connection to receive this post.'});
  }
  await db.query('INSERT INTO post_shares(post_id,user_id,channel,recipient_id) VALUES($1,$2,$3,$4)',[id,uid,channel,recipient]);
  const c=await db.query('SELECT count(*)::int AS total FROM post_shares WHERE post_id=$1',[id]);
  return res.json({shares_count:c.rows[0].total});
 }
 if(b.action==='edit'){
  const id=Number(b.post_id),body=String(b.body||'').trim(),category=String(b.category||'General Updates').trim().slice(0,80),date=validDate(b.last_date);
  if(!Number.isInteger(id)||id<1)return res.status(400).json({error:'Invalid post.'});
  if(!body)return res.status(400).json({error:'Post content cannot be empty.'});
  if(body.length>5000)return res.status(400).json({error:'Post is too long.'});
  if(date===false)return res.status(400).json({error:'Enter a valid last date.'});
  if(categoryNeedsDeadline(category)&&!date)return res.status(400).json({error:'Please add a last date for this post category.'});
  const current=await db.query('SELECT audience,comment_policy,community_id FROM posts WHERE id=$1 AND user_id=$2',[id,uid]);if(!current.rowCount)return res.status(404).json({error:'Post not found or you do not have permission to edit it.'});
  const audience=validAudience.includes(b.audience)?b.audience:current.rows[0].audience,commentPolicy=validComments.includes(b.comment_policy)?b.comment_policy:current.rows[0].comment_policy,communityId=b.community_id?Number(b.community_id):(audience==='community'?current.rows[0].community_id:null);
  if(audience==='community'&&(!communityId||!(await db.query("SELECT id FROM community_memberships WHERE community_id=$1 AND user_id=$2 AND member_status='active'",[communityId,uid])).rowCount))return res.status(400).json({error:'Choose a community you belong to.'});
  const updated=await db.query('UPDATE posts SET body=$1,category=$2,last_date=$3,audience=$4,comment_policy=$5,community_id=$6 WHERE id=$7 AND user_id=$8 RETURNING id,body,category,last_date,audience,comment_policy,community_id,created_at',[body,category,date,audience,commentPolicy,audience==='community'?communityId:null,id,uid]);
  if(!updated.rowCount)return res.status(404).json({error:'Post not found or you do not have permission to edit it.'});return res.json({post:updated.rows[0]});
 }
 if(b.action==='delete'){
  const id=Number(b.post_id);if(!Number.isInteger(id)||id<1)return res.status(400).json({error:'Invalid post.'});
  const deleted=await db.query('DELETE FROM posts WHERE id=$1 AND user_id=$2 RETURNING id',[id,uid]);if(!deleted.rowCount)return res.status(404).json({error:'Post not found or you do not have permission to delete it.'});return res.json({deleted:true,post_id:id});
 }
 const body=String(b.body||'').trim();if(!body)return res.status(400).json({error:'Write something before posting.'});if(body.length>5000)return res.status(400).json({error:'Post is too long.'});
 const cat=String(b.category||'General Updates').trim().slice(0,80),date=validDate(b.last_date);
 if(date===false)return res.status(400).json({error:'Enter a valid last date.'});if(categoryNeedsDeadline(cat)&&!date)return res.status(400).json({error:'Please add a last date for this post category.'});
 const audience=validAudience.includes(b.audience)?b.audience:'anyone',commentPolicy=validComments.includes(b.comment_policy)?b.comment_policy:'anyone',communityId=b.community_id?Number(b.community_id):null,originalId=b.original_post_id?Number(b.original_post_id):null;
 if(audience==='community'&&(!communityId||!(await db.query("SELECT id FROM community_memberships WHERE community_id=$1 AND user_id=$2 AND member_status='active'",[communityId,uid])).rowCount))return res.status(400).json({error:'Choose a community you belong to.'});
 if(originalId){const original=await db.query('SELECT * FROM posts WHERE id=$1',[originalId]);if(!original.rowCount||!(await canSeePost(original.rows[0],uid)))return res.status(404).json({error:'Original post is unavailable to you.'});}
 const p=await db.query('INSERT INTO posts (user_id,body,category,last_date,audience,comment_policy,community_id,original_post_id) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id,created_at,last_date,audience,comment_policy,community_id,original_post_id',[uid,body,cat,date,audience,commentPolicy,audience==='community'?communityId:null,originalId]);
 if(originalId)await db.query("INSERT INTO post_shares(post_id,user_id,channel) VALUES($1,$2,'orgconnect')",[originalId,uid]);
 return res.status(201).json({post:p.rows[0]});
}