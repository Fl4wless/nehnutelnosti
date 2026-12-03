import tseslint from 'typescript-eslint';
export default tseslint.config({ignores:['dist/**','node_modules/**','docs/audit/**','.nx/**']},...tseslint.configs.recommended,{rules:{'@typescript-eslint/no-unused-vars':['error',{argsIgnorePattern:'^_',varsIgnorePattern:'^_'}]}});
