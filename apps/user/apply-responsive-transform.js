const fs = require('fs');
const path = require('path');

// Transformation rules for mobile-first responsive design
const transformations = [
  // Wrapper containers
  {
    pattern: /className="relative min-h-screen/g,
    replacement: 'className="min-h-dvh bg-[var(--ds-bg)]" style={{ backgroundImage: \'var(--ds-gradient-surface)\' }}\n    className="relative z-10 mobile-page max-w-5xl mx-auto'
  },
  {
    pattern: /className="min-h-screen/g,
    replacement: 'className="min-h-dvh'
  },
  
  // Main content wrapper
  {
    pattern: /mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8/g,
    replacement: 'mobile-page max-w-5xl mx-auto px-3 md:px-6 py-4 md:py-6'
  },
  {
    pattern: /mx-auto max-w-7xl px-2 md:px-6/g,
    replacement: 'mobile-page max-w-5xl mx-auto px-3 md:px-6'
  },
  
  // Typography scaling
  {
    pattern: /className="tn-h3/g,
    replacement: 'className="text-lg md:text-xl lg:text-2xl font-semibold'
  },
  {
    pattern: /className="tn-h4/g,
    replacement: 'className="text-base md:text-lg lg:text-xl font-semibold'
  },
  {
    pattern: /className="tn-body "/g,
    replacement: 'className="text-sm md:text-base '
  },
  {
    pattern: /className="tn-body-sm"/g,
    replacement: 'className="text-xs md:text-sm'
  },
  {
    pattern: /className="tn-caption"/g,
    replacement: 'className="text-xs'
  },
  
  // Padding & spacing
  {
    pattern: /p-6/g,
    replacement: 'p-3 md:p-4 lg:p-6'
  },
  {
    pattern: /p-5 sm:p-6/g,
    replacement: 'p-3 md:p-4 lg:p-6'
  },
  {
    pattern: /p-4 sm:p-5/g,
    replacement: 'p-3 md:p-4 lg:p-5'
  },
  {
    pattern: /gap-6/g,
    replacement: 'gap-2 md:gap-3 lg:gap-4'
  },
  {
    pattern: /gap-4/g,
    replacement: 'gap-2 md:gap-3'
  },
  {
    pattern: /space-y-6/g,
    replacement: 'space-y-3 md:space-y-4 lg:space-y-6'
  },
  {
    pattern: /space-y-4/g,
    replacement: 'space-y-2 md:space-y-3 lg:space-y-4'
  },
  
  // Grid columns
  {
    pattern: /grid-cols-4/g,
    replacement: 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5'
  },
  {
    pattern: /grid-cols-3/g,
    replacement: 'grid-cols-2 md:grid-cols-3'
  },
  {
    pattern: /grid-cols-2/g,
    replacement: 'grid-cols-1 sm:grid-cols-2'
  },
  
  // Buttons & touch targets
  {
    pattern: /className="[^"]*min-h-11[^"]*"/g,
    replacement: (match) => match.replace('min-h-11', 'h-10 md:h-11')
  },
  {
    pattern: /h-11 w-11/g,
    replacement: 'h-10 md:h-11 w-10 md:w-11'
  },
  {
    pattern: /rounded-2xl/g,
    replacement: 'rounded-lg md:rounded-2xl'
  },
];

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

files.forEach(file => {
  const filePath = path.join(__dirname, file);
  if (!fs.existsSync(filePath)) {
    console.log(`⊘ SKIPPED: ${file} (not found)`);
    skipped++;
    return;
  }

  try {
    let content = fs.readFileSync(filePath, 'utf-8');
    const original = content;
    
    // Apply transformations
    transformations.forEach(({ pattern, replacement }) => {
      content = content.replace(pattern, replacement);
    });
    
    if (content !== original) {
      fs.writeFileSync(filePath, content, 'utf-8');
      console.log(`✓ UPDATED: ${file}`);
      updated++;
    } else {
      console.log(`~ NO CHANGES: ${file}`);
    }
  } catch (err) {
    console.error(`✗ ERROR: ${file} - ${err.message}`);
    errors.push({ file, error: err.message });
  }
});

console.log(`\n${'='.repeat(60)}`);
console.log(`Summary: ${updated} updated, ${skipped} skipped, ${errors.length} errors`);
if (errors.length > 0) {
  console.log('\nErrors:');
  errors.forEach(({ file, error }) => console.log(`  - ${file}: ${error}`));
}
