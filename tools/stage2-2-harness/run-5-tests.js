async function runTest(runNumber) {
  console.log(`=== TEST RUN ${runNumber} ===`);
  const { spawn } = require('child_process');
  return new Promise((resolve) => {
    const proc = spawn('node', ['run-stage3.mjs'], { cwd: 'C:\\Users\\Bishal\\OneDrive\\Desktop\\Projects\\AVYRA\\tools\\stage2-2-harness' });
    let output = '';
    proc.stdout.on('data', d => { output += d.toString(); });
    proc.stderr.on('data', d => { output += d.toString(); });
    proc.on('close', () => {
      const lines = output.split('\n').filter(l => l.includes('session_end') || l.includes('cleanupWarning') || l.includes('after_end_state') || l.includes('RESULT'));
      lines.forEach(l => console.log(l));
      resolve();
    });
  });
}

async function main() {
  for (let i = 1; i <= 5; i++) {
    await runTest(i);
    await new Promise(r => setTimeout(r, 5000));
  }
  console.log('All 5 tests completed');
}
main();
