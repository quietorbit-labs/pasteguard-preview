const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const c={};vm.createContext(c);vm.runInContext(fs.readFileSync(path.join(__dirname,'../extension/detector.js'),'utf8'),c);
const scan=c.PasteGuard.scan;let passed=0;
function test(name,fn){fn();passed++;console.log('PASS '+name);}
test('different passwords stay distinct and a repeated password keeps its label',()=>{
 const s=scan('password="FakeAlpha_17"\npassword="FakeBeta_29"\npassword="FakeAlpha_17"\nrequest_id=req_9');
 assert.equal(s.redacted,'password="[REDACTED_1]"\npassword="[REDACTED_2]"\npassword="[REDACTED_1]"\nrequest_id=req_9');
 assert.equal(s.findings.length,3);assert.equal(s.findings[2].replacement,'[REDACTED_1]');
 assert(!JSON.stringify(s).includes('FakeAlpha'));
});
test('same value in a password label and bearer header shares a label',()=>assert.equal(scan('password=FakeShared_123456\nBearer FakeShared_123456').redacted,'password=[REDACTED_1]\nBearer [REDACTED_1]'));
test('existing labels reserve their numbers without losing new matches',()=>assert.equal(scan('password=[REDACTED_1]\npassword=FakeNew_123\npassword=[REDACTED_3]').redacted,'password=[REDACTED_1]\npassword=[REDACTED_2]\npassword=[REDACTED_3]'));
test('custom terms cannot corrupt existing output labels',()=>assert.equal(scan('password=FakeValue_17\n[REDACTED_4]',{customTerms:['REDACTED']}).redacted,'password=[REDACTED_1]\n[REDACTED_4]'));
test('legacy markers stay compatible',()=>assert.equal(scan('password=[REDACTED]\npassword=FakeValue_17').redacted,'password=[REDACTED]\npassword=[REDACTED_1]'));
test('rechecking is idempotent even with private terms and guessing',()=>{const opts={customTerms:['REDACTED'],detectLikelySecrets:true};const a=scan('password=FakeValue_17\nBearer FakeOther_1234567',opts).redacted;assert.equal(scan(a,opts).redacted,a);});
test('numbering starts fresh for a separate check',()=>{scan('password=FakeOld_123');assert.equal(scan('password=FakeNew_456').redacted,'password=[REDACTED_1]');});
test('multi-digit labels remain stable and are not scanned again',()=>{const text=Array.from({length:15},(_,i)=>'password=FakeDifferent_'+i).join('\n');const s=scan(text);assert(s.redacted.endsWith('[REDACTED_15]'));assert.equal(scan(s.redacted).findings.length,0);});
console.log(passed+' numbered-label checks passed.');
