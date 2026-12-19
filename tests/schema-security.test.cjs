const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs');
const sql = fs.readFileSync(new URL('file:' + __dirname + '/../supabase_schema.sql'), 'utf8');

test('auditor can read and insert but never gets full access', () => {
  assert.match(sql, /FOR SELECT\s+TO authenticated\s+USING \(\s*get_current_user_role\(\) = 'auditor'/i);
  assert.match(sql, /FOR INSERT\s+TO authenticated\s+WITH CHECK \(\s*get_current_user_role\(\) = 'auditor'/i);
  assert.doesNotMatch(sql, /FOR ALL\s+TO authenticated\s+USING \(\s*get_current_user_role\(\) = 'auditor'/i);
});

test('no anonymous write policy is created for financial transactions', () => {
  assert.doesNotMatch(sql, /CREATE POLICY "Public Fallback Policy"/i);
  assert.doesNotMatch(sql, /TO anon\s+USING \(true\)/i);
});
