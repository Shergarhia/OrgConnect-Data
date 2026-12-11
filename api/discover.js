import {db} from '../lib/platform.js';
export const access='user';
export const methods=['GET'];
const categories={all:null,research_papers:['journal_paper','conference_paper','publication'],patents:['patent'],books:['book'],book_chapters:['book_chapter'],projects:['project'],internships:['internship'],certifications:['certification'],awards:['award'],other:['fdp','workshop','consultancy','responsibility','conference','membership','achievement']};
export default async function(req,res){
 const uid=req.user.id,q=String(req.query.q||'').trim().slice(0,120),like='%'+q+'%';
 const category=String(req.query.category||'all'),scope=String(req.query.scope||'global');
 const country=String(req.query.country||'').trim().slice(0,100),communityId=Number(req.query.community_id||0);
 if(!Object.prototype.hasOwnProperty.call(categories,category))return res.status(400).json({error:'Invalid research category.'});
 if(!['global','community','country'].includes(scope))return res.status(400).json({error:'Invalid search scope.'});
 if(scope==='community'&&(!Number.isInteger(communityId)||communityId<1))return res.status(400).json({error:'Select an institution community.'});
 if(scope==='country'&&!country)return res.status(400).json({error:'Enter a country to search.'});
 if(scope==='community'){const c=await db.query('SELECT id FROM communities WHERE id=$1',[communityId]);if(!c.rowCount)return res.status(404).json({error:'Selected institution community was not found.'});}
 const types=categories[category],params=[q,like],filters=[];
 if(types){params.push(types);filters.push('AND a.item_type=ANY($'+params.length+'::text[])')}
 if(scope==='community'){params.push(communityId);filters.push("AND EXISTS(SELECT 1 FROM community_memberships cm WHERE cm.user_id=a.user_id AND cm.community_id=$"+params.length+" AND cm.member_status='active')")}
 if(scope==='country'){params.push('%'+country+'%');filters.push('AND p.location ILIKE $'+params.length)}
 const sql="SELECT a.id,a.user_id,a.item_type,a.title,a.details,a.verification_status,a.created_at,COALESCE(p.full_name,'OrgConnect Member') AS author_name,COALESCE(p.designation,'') AS designation,COALESCE(p.institution,'') AS institution,COALESCE(p.location,'') AS location FROM academic_items a JOIN profiles p ON p.user_id=a.user_id AND p.profile_visibility='public' WHERE a.visibility='public' AND ($1='' OR a.title ILIKE $2 OR a.item_type ILIKE $2 OR a.details::text ILIKE $2 OR p.full_name ILIKE $2 OR p.institution ILIKE $2 OR p.research_interests::text ILIKE $2) "+filters.join(' ')+" ORDER BY a.created_at DESC LIMIT 150";
 const r=await db.query(sql,params);
 return res.json({items:r.rows,total:r.rowCount,filters:{category,scope,country:scope==='country'?country:null,community_id:scope==='community'?communityId:null}});
}