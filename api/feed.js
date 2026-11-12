import { db } from 'hatchable';
export const access = 'user';
export const methods = ['GET','POST'];
export default async function(req,res) {
  const uid = req.user.id;
  if (req.method === 'GET') {
    const r = await db.query(`SELECT p.id,p.user_id,p.body,p.category,p.attachment_url,p.created_at,
      COALESCE(pr.full_name, CASE WHEN p.user_id='demo-professor' THEN 'Dr. Aditi Sharma' ELSE 'OrgConnect Member' END) AS author_name,
      COALESCE(pr.headline, CASE WHEN p.user_id='demo-professor' THEN 'Associate Professor | AI & Data Science' ELSE 'Student · OrgConnect' END) AS author_headline,
      COALESCE(pr.institution, CASE WHEN p.user_id='demo-professor' THEN 'Northstar Institute of Technology' ELSE '' END) AS institution,
      COALESCE(pr.avatar_url,'') AS avatar_url,
      (SELECT count(*)::int FROM post_likes l WHERE l.post_id=p.id) AS likes_count,
      EXISTS(SELECT 1 FROM post_likes l WHERE l.post_id=p.id AND l.user_id=$1) AS liked,
      (SELECT count(*)::int FROM comments c WHERE c.post_id=p.id) AS comments_count
      FROM posts p LEFT JOIN profiles pr ON pr.user_id=p.user_id AND (pr.profile_visibility='public' OR pr.user_id=$1)
      ORDER BY p.created_at DESC,p.id DESC LIMIT 40`,[uid]);
    return res.json({posts:r.rows});
  }
  const b=req.body||{};
  if (b.action==='like') {
    const id=Number(b.post_id); if(!Number.isInteger(id)||id<1)return res.status(400).json({error:'Invalid post.'});
    const exists=await db.query('SELECT id FROM post_likes WHERE post_id=$1 AND user_id=$2',[id,uid]);
    if(exists.rows.length) await db.query('DELETE FROM post_likes WHERE post_id=$1 AND user_id=$2',[id,uid]);
    else await db.query('INSERT INTO post_likes (post_id,user_id) VALUES ($1,$2)',[id,uid]);
    const c=await db.query('SELECT count(*)::int AS total FROM post_likes WHERE post_id=$1',[id]);
    return res.json({liked:!exists.rows.length,likes_count:c.rows[0].total});
  }
  if (b.action==='comment') {
    const id=Number(b.post_id), body=String(b.body||'').trim();
    if(!Number.isInteger(id)||id<1||!body)return res.status(400).json({error:'A comment is required.'});
    if(body.length>2000)return res.status(400).json({error:'Comment is too long.'});
    const c=await db.query('INSERT INTO comments (post_id,user_id,body) VALUES ($1,$2,$3) RETURNING id,body,created_at',[id,uid,body]);
    return res.status(201).json({comment:c.rows[0]});
  }
  const body=String(b.body||'').trim();
  if(!body)return res.status(400).json({error:'Write something before posting.'});
  if(body.length>5000)return res.status(400).json({error:'Post is too long.'});
  const cat=String(b.category||'General Updates').slice(0,80);
  const p=await db.query('INSERT INTO posts (user_id,body,category) VALUES ($1,$2,$3) RETURNING id,created_at',[uid,body,cat]);
  return res.status(201).json({post:p.rows[0]});
}