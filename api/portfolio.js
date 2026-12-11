import { db } from '../lib/platform.js';
export const access = 'user';
export const methods = ['GET','POST','PUT','DELETE'];
const allowed=['publication','journal_paper','conference_paper','patent','book','book_chapter','project','certification','fdp','workshop','award','consultancy','responsibility','conference','membership','internship','achievement'];
function cleanDetails(value){const out={};if(!value||typeof value!=='object'||Array.isArray(value))return out;for(const [k,v] of Object.entries(value).slice(0,40)){const key=String(k).trim().slice(0,60);if(key)out[key]=String(v??'').trim().slice(0,2000)}return out}
function cleanRow(row){const type=String(row.item_type||row.category||'').trim().toLowerCase().replace(/[ /-]+/g,'_');const title=String(row.title||'').trim();return {type,title,details:cleanDetails(row.details||row)}}
function validateAchievement(x){
 const d=x.details||{},required={
  journal_paper:['journal_name','publisher','author_position','total_authors','month','year','indexing'],
  conference_paper:['conference_name','publisher','author_position','total_authors','month','year','indexing'],
  patent:['patent_type','patent_status','author_position','total_authors','filing_date','publication_date'],
  book:['publisher','author_position','total_authors','month','year'],
  book_chapter:['book_title','publisher','author_position','total_authors','month','year'],
  internship:['employer_name','role','start_date'],
  project:['role','start_date','project_status'],
  certification:['issuing_organization','issue_date'],
  fdp:['organizer','start_date','duration','participation_role'],
  workshop:['organizer','start_date','participation_role'],
  award:['awarding_organization','recognition_date','recognition_level'],
  consultancy:['client_organization','role','start_date'],
  responsibility:['institution_name','start_date','description'],
  conference:['event_name','organizer','event_date','participation_role'],
  membership:['membership_grade','start_date','membership_status'],
  achievement:['description']
 };
 const missing=(required[x.type]||[]).filter(k=>!String(d[k]??'').trim());
 if(missing.length)return 'Missing required fields: '+missing.join(', ')+'.';
 if(['journal_paper','conference_paper','book','book_chapter'].includes(x.type)){const pos=Number(d.author_position),total=Number(d.total_authors),year=Number(d.year);if(!Number.isInteger(pos)||!Number.isInteger(total)||pos<1||total<1||pos>total)return 'Author position must be between 1 and total authors.';if(!Number.isInteger(year)||year<1900||year>2100)return 'Enter a valid publication year.'}
 if(x.type==='patent'){const pos=Number(d.author_position),total=Number(d.total_authors);if(!Number.isInteger(pos)||!Number.isInteger(total)||pos<1||total<1||pos>total)return 'Inventor position must be between 1 and total inventors.'}
 if(d.start_date&&d.end_date&&d.end_date<d.start_date)return 'End date cannot be earlier than start date.';
 return null;
}
export default async function(req,res) {
 const uid=req.user.id;
 if(req.method==='GET') {
  const r=await db.query('SELECT id,item_type,title,details,verification_status,visibility,created_at FROM academic_items WHERE user_id=$1 ORDER BY created_at DESC',[uid]);
  return res.json({items:r.rows});
 }
 if(req.method==='PUT') {
  const b=req.body||{},id=Number(b.id),x=cleanRow(b);
  if(!Number.isInteger(id)||id<1)return res.status(400).json({error:'Invalid record.'});
  if(!allowed.includes(x.type)||!x.title)return res.status(400).json({error:'Choose a valid category and enter a title.'});
  const issue=validateAchievement(x);if(issue)return res.status(400).json({error:issue});
  const visibility=['public','connections','private'].includes(b.visibility)?b.visibility:'public';
  const r=await db.query('UPDATE academic_items SET item_type=$1,title=$2,details=$3::jsonb,visibility=$4 WHERE id=$5 AND user_id=$6 RETURNING id,item_type,title,details,verification_status,visibility,created_at',[x.type,x.title,JSON.stringify(x.details),visibility,id,uid]);
  return r.rowCount?res.json({item:r.rows[0]}):res.status(404).json({error:'Record not found.'});
 }
 if(req.method==='DELETE') {
  const id=Number((req.body||{}).id);
  if(!Number.isInteger(id)||id<1)return res.status(400).json({error:'Invalid record.'});
  const r=await db.query('DELETE FROM academic_items WHERE id=$1 AND user_id=$2 RETURNING id',[id,uid]);
  return r.rowCount ? res.json({ok:true}) : res.status(404).json({error:'Record not found.'});
 }
 const b=req.body||{};
 if(b.action==='bulk_import'){
  if(!Array.isArray(b.items)||!b.items.length)return res.status(400).json({error:'No CSV rows were supplied.'});
  if(b.items.length>500)return res.status(400).json({error:'Import is limited to 500 rows per CSV. Split larger files into batches.'});
  const rows=b.items.map(cleanRow),errors=[];
  rows.forEach((x,i)=>{if(!allowed.includes(x.type))errors.push({row:i+2,error:'Unknown achievement category.'});else if(!x.title)errors.push({row:i+2,error:'Title is required.'});else{const issue=validateAchievement(x);if(issue)errors.push({row:i+2,error:issue})}});
  if(errors.length)return res.status(400).json({error:'CSV validation failed. No records were imported.',row_errors:errors.slice(0,100)});
  const visibility=['public','connections','private'].includes(b.visibility)?b.visibility:'public';
  let imported=0;
  for(const x of rows){await db.query('INSERT INTO academic_items (user_id,item_type,title,details,verification_status,visibility) VALUES ($1,$2,$3,$4::jsonb,$5,$6)',[uid,x.type,x.title,JSON.stringify(x.details),'self_declared',visibility]);imported++}
  return res.status(201).json({ok:true,imported});
 }
 const x=cleanRow(b);
 if(!allowed.includes(x.type))return res.status(400).json({error:'Choose a valid portfolio category.'});
 if(!x.title)return res.status(400).json({error:'Title is required.'});
 if(x.title.length>240)return res.status(400).json({error:'Title is too long.'});
 const issue=validateAchievement(x);if(issue)return res.status(400).json({error:issue});
 const visibility=['public','connections','private'].includes(b.visibility)?b.visibility:'public';
 const r=await db.query('INSERT INTO academic_items (user_id,item_type,title,details,verification_status,visibility) VALUES ($1,$2,$3,$4::jsonb,$5,$6) RETURNING id,item_type,title,details,verification_status,visibility,created_at',[uid,x.type,x.title,JSON.stringify(x.details),'self_declared',visibility]);
 return res.status(201).json({item:r.rows[0]});
}