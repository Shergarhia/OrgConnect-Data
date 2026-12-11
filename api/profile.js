import { db, storage } from '../lib/platform.js';
import { auth } from 'hatchable';
export const access = 'user';
export const methods = ['GET','POST'];
export default async function (req,res) {
  const user = req.user;
  if (req.method === 'GET') {
    const result = await db.query('SELECT * FROM profiles WHERE user_id = $1 LIMIT 1',[user.id]);
    if (!result.rows.length) return res.json({ profile: null, user: { name: user.name || '', email: user.email || '', image: user.image || '' } });
    const p = result.rows[0];
    const photo = await db.query("SELECT storage_key FROM uploads WHERE user_id=$1 AND document_type='profile_photo' ORDER BY created_at DESC,id DESC LIMIT 1",[user.id]);
    if(photo.rows.length){try{p.avatar_url=await storage.url(photo.rows[0].storage_key)}catch(e){console.error('Profile photo URL refresh failed:',e.message)}}
    const counts = await db.query("SELECT item_type, count(*)::int AS total FROM academic_items WHERE user_id = $1 GROUP BY item_type",[user.id]);
    return res.json({ profile:p, user:{name:user.name || '',email:user.email || '',image:user.image || ''}, counts:counts.rows });
  }
  const b = req.body || {};
  const fullName = String(b.full_name || user.name || '').trim().slice(0,120);
  if (!fullName) return res.status(400).json({error:'Full name is required.'});
  const skills = Array.isArray(b.skills) ? b.skills.map(x=>String(x).trim()).filter(Boolean).slice(0,40) : [];
  const interests = Array.isArray(b.research_interests) ? b.research_interests.map(x=>String(x).trim()).filter(Boolean).slice(0,40) : [];
  const photo = await db.query("SELECT storage_key FROM uploads WHERE user_id=$1 AND document_type='profile_photo' ORDER BY created_at DESC,id DESC LIMIT 1",[user.id]);
  let savedAvatar = String(b.avatar_url || user.image || '').slice(0,1000);
  if(photo.rows.length){try{savedAvatar='/api/profile-photo?user_id='+encodeURIComponent(user.id)}catch(e){console.error('Profile photo URL refresh failed:',e.message)}}
  const vals = [
    user.id, String(b.account_type || 'professional').slice(0,30), fullName,
    String(b.headline || '').slice(0,180), String(b.institution || '').slice(0,180),
    String(b.department || '').slice(0,140), String(b.designation || '').slice(0,100),
    String(b.location || '').slice(0,120), String(b.about || '').slice(0,4000),
    savedAvatar, String(b.website || '').slice(0,500),
    String(b.linkedin_url || '').slice(0,500), skills, interests,
    ['public','connections','private'].includes(b.profile_visibility) ? b.profile_visibility : 'public'
  ];
  const q = await db.query(`INSERT INTO profiles
    (user_id,account_type,full_name,headline,institution,department,designation,location,about,avatar_url,website,linkedin_url,skills,research_interests,profile_visibility)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
    ON CONFLICT (user_id) DO UPDATE SET
    account_type=EXCLUDED.account_type,full_name=EXCLUDED.full_name,headline=EXCLUDED.headline,
    institution=EXCLUDED.institution,department=EXCLUDED.department,designation=EXCLUDED.designation,
    location=EXCLUDED.location,about=EXCLUDED.about,avatar_url=EXCLUDED.avatar_url,
    website=EXCLUDED.website,linkedin_url=EXCLUDED.linkedin_url,skills=EXCLUDED.skills,
    research_interests=EXCLUDED.research_interests,profile_visibility=EXCLUDED.profile_visibility,updated_at=now()
    RETURNING *`,vals);
  if(photo.rows.length){try{q.rows[0].avatar_url=await storage.url(photo.rows[0].storage_key)}catch(e){console.error('Profile photo URL signing failed:',e.message)}}
  return res.json({profile:q.rows[0]});
}