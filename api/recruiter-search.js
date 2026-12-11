import {db} from '../lib/platform.js';
export const access = 'user';
export const methods=['GET'];export default async function(req,res){const q=String(req.query.q||'').trim().slice(0,100),term='%'+q+'%',type=String(req.query.type||'all');const r=await db.query(`SELECT p.user_id,p.full_name,p.headline,p.institution,p.department,p.designation,p.location,p.skills,p.research_interests,
 (SELECT COUNT(*)::int FROM academic_items a WHERE a.user_id=p.user_id AND a.visibility='public') AS portfolio_count,
 (SELECT COUNT(*)::int FROM academic_items a WHERE a.user_id=p.user_id AND a.item_type='publication' AND a.visibility='public') AS publications,
 (SELECT COUNT(*)::int FROM academic_items a WHERE a.user_id=p.user_id AND a.item_type='patent' AND a.visibility='public') AS patents
 FROM profiles p WHERE p.profile_visibility='public'
 AND ($1='' OR p.full_name ILIKE $2 OR p.headline ILIKE $2 OR p.institution ILIKE $2 OR p.department ILIKE $2 OR p.designation ILIKE $2 OR array_to_string(p.skills,' ') ILIKE $2 OR array_to_string(p.research_interests,' ') ILIKE $2)
 AND ($3='all' OR p.account_type=$3) ORDER BY portfolio_count DESC,p.full_name LIMIT 100`,[q,term,type]);return res.json({candidates:r.rows});}