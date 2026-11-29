import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Files to update
const files = [
  'src/pages/Saved.tsx',
  'src/pages/VideoDetail.tsx',
  'src/features/live/pages/LiveDiscoveryPage.tsx',
  'src/features/live/pages/LiveRoomPage.tsx',
  'src/features/live/pages/LiveCreatorStudioPage.tsx',
  'src/pages/Settings.tsx',
  'src/pages/AppearanceSettings.tsx',
  'src/pages/PageDesignSettings.tsx',
  'src/pages/Earnings.tsx',
  'src/pages/PaymentHistory.tsx',
  'src/pages/PayoutHistory.tsx',
  'src/pages/TransactionHistory.tsx',
  'src/pages/TxDetail.tsx',
  'src/pages/PaymentReview.tsx',
  'src/pages/PaymentResult.tsx',
  'src/pages/Studio.tsx',
  'src/pages/Help.tsx',
  'src/pages/Guidelines.tsx',
  'src/pages/PrivacySecurity.tsx',
  'src/pages/Security.tsx',
  'src/pages/Auth.tsx',
  'src/pages/Blocked.tsx',
  'src/pages/Withdrawal.tsx',
  'src/pages/CoinRecharge.tsx',
  'src/pages/GiftCatalog.tsx',
  'src/pages/ReportUser.tsx',
  'src/pages/EditProfile.tsx'
];

let updated = 0;
let skipped = 0;
let errors = [];
let changedLines = 0;

files.forEach(file => {
  const filePath = path.join(__dirname, file);
  if (!fs.existsSync(filePath)) {
    console.log(`⊘ SKIP: ${file}`);
    skipped++;
    return;
  }

  try {
    let content = fs.readFileSync(filePath, 'utf-8');
    const original = content;
    
    // Apply comprehensive transformations
    // 1. Main wrapper - min-h-screen to min-h-dvh
    content = content.replace(/className="min-h-screen/g, 'className="min-h-dvh');
    content = content.replace(/className="relative min-h-screen/g, 'className="min-h-dvh bg-[var(--ds-bg)]"');
    
    // 2. Main page container
    content = content.replace(/mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8/g, 'mobile-page max-w-5xl mx-auto px-3 md:px-6 py-4 md:py-6');
    content = content.replace(/mx-auto max-w-7xl px-2 md:px-6 py-4 md:py-5/g, 'mobile-page max-w-5xl mx-auto px-3 md:px-6 py-4 md:py-5');
    
    // 3. Padding uniformization
    content = content.replace(/\bp-6(?!.*md:)/g, 'p-3 md:p-4 lg:p-6');
    content = content.replace(/\bp-5 sm:p-6/g, 'p-3 md:p-4 lg:p-6');
    content = content.replace(/\bp-4 sm:p-5/g, 'p-3 md:p-4');
    
    // 4. Gaps
    content = content.replace(/\bgap-6(?!.*md:)/g, 'gap-2 md:gap-3 lg:gap-4');
    content = content.replace(/\bgap-4(?!.*md:)/g, 'gap-2 md:gap-3');
    
    // 5. Roundedness
    content = content.replace(/rounded-2xl(?!.*md:)/g, 'rounded-lg md:rounded-2xl');
    
    // 6. Typography (tn-* to responsive classes)
    content = content.replace(/className="tn-h3/g, 'className="text-lg md:text-xl lg:text-2xl font-semibold');
    content = content.replace(/className="tn-h4/g, 'className="text-base md:text-lg font-semibold');
    
    if (content !== original) {
      fs.writeFileSync(filePath, content, 'utf-8');
      const delta = content.split('\n').length - original.split('\n').length;
      console.log(`✓ ${file}`);
      updated++;
    } else {
      console.log(`~ ${file}`);
    }
  } catch (err) {
    console.error(`✗ ${file}: ${err.message}`);
    errors.push({ file, error: err.message });
  }
});

console.log(`\n${'='.repeat(60)}`);
console.log(`Summary: ${updated} updated, ${skipped} skipped, ${errors.length} errors`);
