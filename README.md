# Chifoumi Babi
1. `npm install` (Node 20.9 ou plus).
2. Sur supabase.com : créer un projet, ouvrir « SQL Editor », coller `supabase/schema.sql`, puis « Run ».
3. Créer `.env.local` à la racine :
   NEXT_PUBLIC_SUPABASE_URL=https://votre-projet.supabase.co
   NEXT_PUBLIC_SUPABASE_KEY=votre clé publique (anon ou publishable, jamais la clé secrète)
4. `npm run dev`, puis ouvrir http://localhost:3000.
5. Vercel : importer le dépôt GitHub et ajouter les deux mêmes variables.
Reste à faire : comptes, classement, championnat, sons, statistiques.
