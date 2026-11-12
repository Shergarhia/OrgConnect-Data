INSERT INTO profiles (user_id, account_type, full_name, headline, institution, department, designation, location, about, skills, research_interests)
SELECT 'demo-professor', 'professional', 'Dr. Aditi Sharma', 'Associate Professor | AI & Data Science', 'Northstar Institute of Technology', 'Computer Science & Engineering', 'Associate Professor', 'Chandigarh, India', 'Researcher and educator working at the intersection of trustworthy AI, multimodal learning, and applied data science. Interested in interdisciplinary collaboration and mentoring emerging researchers.', ARRAY['Artificial Intelligence','Deep Learning','Python','Research Methodology'], ARRAY['Causal AI','Multimodal Learning','Responsible AI']
WHERE NOT EXISTS (SELECT 1 FROM profiles WHERE user_id = 'demo-professor');
INSERT INTO academic_items (user_id, item_type, title, details, verification_status)
SELECT 'demo-professor', 'publication', 'Robust Multimodal Learning for Real-World Applications', '{"journal":"Journal of Applied AI Research","year":"2025","indexing":"Scopus","doi":"10.0000/demo.2025.01","authors":"Aditi Sharma, R. Mehta","abstract":"An illustrative sample record for the OrgConnect demonstration."}'::jsonb, 'self_declared'
WHERE NOT EXISTS (SELECT 1 FROM academic_items WHERE user_id = 'demo-professor' AND title = 'Robust Multimodal Learning for Real-World Applications');
INSERT INTO academic_items (user_id, item_type, title, details, verification_status)
SELECT 'demo-professor', 'patent', 'Smart Context-Aware Learning Assistant', '{"application_number":"IN-DEMO-2025-001","country":"India","status":"Filed","filed_on":"2025-06-12"}'::jsonb, 'self_declared'
WHERE NOT EXISTS (SELECT 1 FROM academic_items WHERE user_id = 'demo-professor' AND title = 'Smart Context-Aware Learning Assistant');
INSERT INTO posts (user_id, body, category)
SELECT 'demo-professor', 'We are exploring robust multimodal learning approaches for real-world academic and industry problems. Looking to connect with researchers and students working in causal AI, computer vision, and responsible machine learning.', 'Research Publications'
WHERE NOT EXISTS (SELECT 1 FROM posts WHERE user_id = 'demo-professor' AND body LIKE 'We are exploring robust multimodal learning%');
INSERT INTO posts (user_id, body, category)
SELECT 'demo-student', 'Our team has started building an accessible campus navigation prototype as part of our semester project. Excited to share progress and learn from the community!', 'Projects'
WHERE NOT EXISTS (SELECT 1 FROM posts WHERE user_id = 'demo-student' AND body LIKE 'Our team has started building%');