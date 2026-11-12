import { db } from 'hatchable';
export const access='user';
export const methods=['GET'];
export default async function(req,res) {
  const term=String(req.query.q||'').trim().slice(0,100), like='%'+term+'%';
  const r=await db.query(`SELECT a.id,a.user_id,a.item_type,a.title,a.details,a.verification_status,a.created_at,
    COALESCE(p.full_name,'OrgConnect Member') AS author_name,COALESCE(p.designation,'') AS designation,COALESCE(p.institution,'') AS institution
    FROM academic_items a LEFT JOIN profiles p ON p.user_id=a.user_id AND p.profile_visibility='public'
    WHERE a.visibility='public' AND ($1='' OR a.title ILIKE $2 OR a.item_type ILIKE $2 OR a.details::text ILIKE $2 OR p.full_name ILIKE $2 OR p.institution ILIKE $2)
    ORDER BY a.created_at DESC LIMIT 80`,[term,like]);
  return res.json({items:r.rows});
}