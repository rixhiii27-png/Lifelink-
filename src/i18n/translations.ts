import type { LanguageCode } from '../types/lifelink';

export interface Translations {
  nav: {
    home: string;
    howItWorks: string;
    bloodBanks: string;
    becomeDonor: string;
    trackRequest: string;
    login: string;
    requestBlood: string;
    dashboard: string;
    logout: string;
  };
  hero: {
    tagline: string;
    headline: string;
    supporting: string;
    ctaRequest: string;
    ctaDonor: string;
    ctaBanks: string;
    regionNote: string;
  };
  stats: {
    heading: string;
    subheading: string;
    donors: string;
    activeRequests: string;
    verifiedPartners: string;
    connections: string;
    liveCaption: string;
  };
  steps: {
    heading: string;
    subheading: string;
    items: Array<{ num: string; title: string; desc: string }>;
  };
  medicalBanner: string;
  footer: {
    tagline: string;
    emergencyLine: string;
    rights: string;
  };
}

export const TRANSLATIONS: Record<LanguageCode, Translations> = {
  en: {
    nav: {
      home: 'Home',
      howItWorks: 'How It Works',
      bloodBanks: 'Blood Banks',
      becomeDonor: 'Become a Donor',
      trackRequest: 'Track Request',
      login: 'Login',
      requestBlood: 'Request Blood',
      dashboard: 'Dashboard',
      logout: 'Sign Out',
    },
    hero: {
      tagline: 'Every connection can make a difference.',
      headline: 'One Community. One Connection. A Lifeline for Someone.',
      supporting:
        'Technology that brings voluntary blood donors and people in need closer together.',
      ctaRequest: 'Request Blood',
      ctaDonor: 'Become a Donor',
      ctaBanks: 'Explore Blood Banks',
      regionNote: 'Serving Bengaluru, Karnataka · Built to scale across India',
    },
    stats: {
      heading: 'Live Network Activity',
      subheading: 'Authentic counts queried directly from the LifeLink Firestore database.',
      donors: 'Registered Voluntary Donors',
      activeRequests: 'Active Verified Requests',
      verifiedPartners: 'Verified Hospital & Blood Centre Partners',
      connections: 'Successful Donor Connections',
      liveCaption: 'Zero fabricated numbers — counters update strictly from verified database activity.',
    },
    steps: {
      heading: 'How LifeLink Works',
      subheading: 'A verified, consent-first five-step coordination model designed for medical safety.',
      items: [
        {
          num: '01',
          title: 'Join the donor network',
          desc: 'Adults (18+) opt in with self-reported blood group, approximate locality, and granular alert controls.',
        },
        {
          num: '02',
          title: 'Submit a verified request',
          desc: 'Patients or family submit hospital details, required component, and units for admin or hospital verification.',
        },
        {
          num: '03',
          title: 'Discover potential nearby donors',
          desc: 'Our backend wave engine notifies opted-in donors in expanding radii (5 km, 10 km, 25 km).',
        },
        {
          num: '04',
          title: 'Connect with willing donors',
          desc: 'Voluntary donors review request details and choose whether to respond or share contact information.',
        },
        {
          num: '05',
          title: 'Coordinate through an authorised blood centre',
          desc: 'Licensed blood-centre clinicians conduct final screening, eligibility checks, and cross-matching.',
        },
      ],
    },
    medicalBanner:
      'Emergency & Medical Safety Notice: LifeLink is a voluntary connection network, not a medical authority or emergency ambulance service. In a medical emergency, contact the hospital or a licensed blood centre immediately. Final donor eligibility and blood component compatibility are always determined by authorised blood-centre clinicians.',
    footer: {
      tagline: 'Every connection can make a difference.',
      emergencyLine: 'India National Emergency: 112 · Ambulance: 108 · e-RaktKosh Helpline: 104',
      rights: 'LifeLink Voluntary Donor Network · Bengaluru, Karnataka, India.',
    },
  },
  kn: {
    nav: {
      home: 'ಮುಖಪುಟ',
      howItWorks: 'ಹೇಗೆ ಕೆಲಸ ಮಾಡುತ್ತದೆ',
      bloodBanks: 'ರಕ್ತ ನಿಧಿಗಳು',
      becomeDonor: 'ದಾನಿಯಾಗಿ',
      trackRequest: 'ವಿನಂತಿ ಟ್ರ್ಯಾಕ್',
      login: 'ಲಾಗಿನ್',
      requestBlood: 'ರಕ್ತ ವಿನಂತಿಸಿ',
      dashboard: 'ಡ್ಯಾಶ್‌ಬೋರ್ಡ್',
      logout: 'ಸೈನ್ ಔಟ್',
    },
    hero: {
      tagline: 'ಪ್ರತಿ ಸಂಪರ್ಕವೂ ಜೀವ ಉಳಿಸುವ ವ್ಯತ್ಯಾಸವನ್ನುಂಟುಮಾಡಬಹುದು.',
      headline: 'ಒಂದು ಸಮುದಾಯ. ಒಂದು ಸಂಪರ್ಕ. ಒಬ್ಬರಿಗೆ ಜೀವನಾಡಿ.',
      supporting:
        'ಸ್ವಯಂಪ್ರೇರಿತ ರಕ್ತದಾನಿಗಳೊಂದಿಗೆ ಸಂಪರ್ಕ ಸಾಧಿಸಿ, ಪರಿಶೀಲಿಸಿದ ರಕ್ತ ಕೇಂದ್ರಗಳನ್ನು ಹುಡುಕಿ ಮತ್ತು ಅಗತ್ಯವಿರುವಾಗ ರಕ್ತದಾನವನ್ನು ಸುರಕ್ಷಿತವಾಗಿ ಸಂಯೋಜಿಸಿ.',
      ctaRequest: 'ರಕ್ತ ವಿನಂತಿಸಿ',
      ctaDonor: 'ದಾನಿಯಾಗಿ ನೋಂದಾಯಿಸಿ',
      ctaBanks: 'ರಕ್ತ ನಿಧಿಗಳನ್ನು ಹುಡುಕಿ',
      regionNote: 'ಬೆಂಗಳೂರು, ಕರ್ನಾಟಕ ಸೇವೆ · ಭಾರತದಾದ್ಯಂತ ವಿಸ್ತರಿಸಲು ನಿರ್ಮಿಸಲಾಗಿದೆ',
    },
    stats: {
      heading: 'ನೇರ ನೆಟ್‌ವರ್ಕ್ ಅಂಕಿಅಂಶಗಳು',
      subheading: 'LifeLink ಡೇಟಾಬೇಸ್‌ನಿಂದ ನೇರವಾಗಿ ಪಡೆದ ನೈಜ ಸಂಖ್ಯೆಗಳು.',
      donors: 'ನೋಂದಾಯಿತ ಸ್ವಯಂಪ್ರೇರಿತ ದಾನಿಗಳು',
      activeRequests: 'ಸಕ್ರಿಯ ಪರಿಶೀಲಿಸಿದ ವಿನಂತಿಗಳು',
      verifiedPartners: 'ಪರಿಶೀಲಿಸಿದ ಆಸ್ಪತ್ರೆ ಮತ್ತು ರಕ್ತ ಕೇಂದ್ರಗಳು',
      connections: 'ಯಶಸ್ವಿ ದಾನಿ ಸಂಪರ್ಕಗಳು',
      liveCaption: 'ಯಾವುದೇ ಕಾಲ್ಪನಿಕ ಸಂಖ್ಯೆಗಳಿಲ್ಲ — ಎಲ್ಲಾ ಅಂಕಿಅಂಶಗಳು ನೈಜ ಡೇಟಾಬೇಸ್ ದಾಖಲೆಗಳಿಂದ ಬರುತ್ತವೆ.',
    },
    steps: {
      heading: 'LifeLink ಹೇಗೆ ಕೆಲಸ ಮಾಡುತ್ತದೆ',
      subheading: 'ವೈದ್ಯಕೀಯ ಸುರಕ್ಷತೆಗಾಗಿ ಪರಿಶೀಲಿಸಿದ ಐದು ಹಂತಗಳ ಸಮನ್ವಯ ಪ್ರಕ್ರಿಯೆ.',
      items: [
        {
          num: '01',
          title: 'ಸ್ವಯಂಪ್ರೇರಿತ ದಾನಿಯಾಗಿ ನೋಂದಾಯಿಸಿ',
          desc: '18+ ವಯಸ್ಕರು ತಮ್ಮ ರಕ್ತದ ಗುಂಪು, ಅಂದಾಜು ಪ್ರದೇಶ ಮತ್ತು ಅಧಿಸೂಚನೆ ಆದ್ಯತೆಗಳೊಂದಿಗೆ ಸೇರಿಕೊಳ್ಳಬಹುದು.',
        },
        {
          num: '02',
          title: 'ರಕ್ತದ ವಿನಂತಿಯನ್ನು ಸಲ್ಲಿಸಿ',
          desc: 'ಆಸ್ಪತ್ರೆಯ ವಿವರಗಳು, ಅಗತ್ಯವಿರುವ ರಕ್ತದ ಘಟಕ, ಯೂನಿಟ್‌ಗಳು ಮತ್ತು ಸಂಪರ್ಕ ಮಾಹಿತಿಯನ್ನು ಸಲ್ಲಿಸಿ.',
        },
        {
          num: '03',
          title: 'ವಿನಂತಿಯನ್ನು ಪರಿಶೀಲಿಸಿ',
          desc: 'ಯಾವುದೇ ಅಧಿಸೂಚನೆ ಕಳುಹಿಸುವ ಮೊದಲು ನಿರ್ವಾಹಕರು ಅಥವಾ ಪರಿಶೀಲಿಸಿದ ಆಸ್ಪತ್ರೆಗಳು ವಿನಂತಿಯನ್ನು ದೃಢೀಕರಿಸುತ್ತಾರೆ.',
        },
        {
          num: '04',
          title: 'ಸಮೀಪದ ಸಂಭಾವ್ಯ ದಾನಿಗಳನ್ನು ಹುಡುಕಿ',
          desc: 'ನಮ್ಮ ಬ್ಯಾಕೆಂಡ್ ವ್ಯವಸ್ಥೆಯು 5 ಕಿ.ಮೀ, 10 ಕಿ.ಮೀ ಮತ್ತು 25 ಕಿ.ಮೀ ವ್ಯಾಪ್ತಿಯಲ್ಲಿ ದಾನಿಗಳಿಗೆ ತಿಳಿಸುತ್ತದೆ.',
        },
        {
          num: '05',
          title: 'ಅಧಿಕೃತ ರಕ್ತ ಕೇಂದ್ರದ ಮೂಲಕ ಸಮನ್ವಯ',
          desc: 'ಪರವಾನಗಿ ಪಡೆದ ರಕ್ತ ಕೇಂದ್ರದ ವೈದ್ಯರು ಅಂತಿಮ ಅರ್ಹತೆ ಮತ್ತು ಹೊಂದಾಣಿಕೆ ಪರೀಕ್ಷೆಯನ್ನು ನಡೆಸುತ್ತಾರೆ.',
        },
      ],
    },
    medicalBanner:
      'ತುರ್ತು ಮತ್ತು ವೈದ್ಯಕೀಯ ಸುರಕ್ಷತಾ ಸೂಚನೆ: ತುರ್ತು ಸಂದರ್ಭದಲ್ಲಿ ತಕ್ಷಣವೇ ಆಸ್ಪತ್ರೆ ಅಥವಾ ಪರವಾನಗಿ ಪಡೆದ ರಕ್ತ ಕೇಂದ್ರವನ್ನು ಸಂಪರ್ಕಿಸಿ. ಅಂತಿಮ ದಾನಿ ಅರ್ಹತೆ ಮತ್ತು ರಕ್ತದ ಹೊಂದಾಣಿಕೆಯನ್ನು ಅಧಿಕೃತ ರಕ್ತ ಕೇಂದ್ರದ ತಜ್ಞರು ಮಾತ್ರ ನಿರ್ಧರಿಸುತ್ತಾರೆ.',
    footer: {
      tagline: 'ಪ್ರತಿ ಸಂಪರ್ಕವೂ ಜೀವ ಉಳಿಸುವ ವ್ಯತ್ಯಾಸವನ್ನುಂಟುಮಾಡಬಹುದು.',
      emergencyLine: 'ರಾಷ್ಟ್ರೀಯ ತುರ್ತು: 112 · ಆಂಬ್ಯುಲೆನ್ಸ್: 108 · ಆರೋಗ್ಯ ಸಹಾಯವಾಣಿ: 104',
      rights: 'LifeLink ಸ್ವಯಂಪ್ರೇರಿತ ರಕ್ತದಾನಿ ನೆಟ್‌ವರ್ಕ್ · ಬೆಂಗಳೂರು, ಕರ್ನಾಟಕ.',
    },
  },
  hi: {
    nav: {
      home: 'होम',
      howItWorks: 'यह कैसे काम करता है',
      bloodBanks: 'ब्लड बैंक',
      becomeDonor: 'रक्तदाता बनें',
      trackRequest: 'अनुरोध ट्रैक करें',
      login: 'लॉगिन',
      requestBlood: 'रक्त अनुरोध करें',
      dashboard: 'डैशबोर्ड',
      logout: 'साइन आउट',
    },
    hero: {
      tagline: 'हर एक जुड़ाव किसी का जीवन बदल सकता है।',
      headline: 'एक समुदाय। एक जुड़ाव। किसी के लिए जीवनरेखा।',
      supporting:
        'स्वैच्छिक रक्तदाताओं से जुड़ें, सत्यापित रक्त केंद्र खोजें और ज़रूरत के समय सुरक्षित रूप से रक्तदान का समन्वय करें।',
      ctaRequest: 'रक्त अनुरोध करें',
      ctaDonor: 'रक्तदाता बनें',
      ctaBanks: 'ब्लड बैंक खोजें',
      regionNote: 'बेंगलुरु, कर्नाटक में सेवारत · पूरे भारत में विस्तार हेतु निर्मित',
    },
    stats: {
      heading: 'लाइव नेटवर्क गतिविधि',
      subheading: 'LifeLink डेटाबेस से सीधे प्राप्त वास्तविक आँकड़े।',
      donors: 'पंजीकृत स्वैच्छिक रक्तदाता',
      activeRequests: 'सक्रिय सत्यापित अनुरोध',
      verifiedPartners: 'सत्यापित अस्पताल एवं रक्त केंद्र',
      connections: 'सफल रक्तदाता जुड़ाव',
      liveCaption: 'कोई काल्पनिक संख्या नहीं — सभी आँकड़े वास्तविक सत्यापित डेटाबेस रिकॉर्ड से अपडेट होते हैं।',
    },
    steps: {
      heading: 'LifeLink कैसे काम करता है',
      subheading: 'चिकित्सा सुरक्षा के लिए सत्यापित पाँच-चरणीय समन्वय प्रक्रिया।',
      items: [
        {
          num: '01',
          title: 'स्वैच्छिक रक्तदाता के रूप में पंजीकरण करें',
          desc: '18+ वयस्क अपना रक्त समूह, अनुमानित क्षेत्र और सूचना प्राथमिकताएँ चुनकर जुड़ सकते हैं।',
        },
        {
          num: '02',
          title: 'रक्त अनुरोध सबमिट करें',
          desc: 'अस्पताल का विवरण, आवश्यक रक्त घटक, यूनिट और संपर्क जानकारी दर्ज करें।',
        },
        {
          num: '03',
          title: 'अनुरोध का सत्यापन',
          desc: 'किसी भी अलर्ट को भेजने से पहले व्यवस्थापक या सत्यापित अस्पताल अनुरोध की पुष्टि करते हैं।',
        },
        {
          num: '04',
          title: 'निकटतम संभावित रक्तदाताओं को सूचित करें',
          desc: 'हमारा बैकएंड इंजन 5 किमी, 10 किमी और 25 किमी के चरणों में संभावित दाताओं को सूचित करता है।',
        },
        {
          num: '05',
          title: 'अधिकृत रक्त केंद्र के माध्यम से समन्वय',
          desc: 'अंतिम पात्रता और क्रॉस-मैचिंग परीक्षण सदैव अधिकृत रक्त केंद्र के विशेषज्ञों द्वारा किया जाता है।',
        },
      ],
    },
    medicalBanner:
      'आपातकालीन एवं चिकित्सा सुरक्षा सूचना: आपात स्थिति में तुरंत अस्पताल या लाइसेंस प्राप्त रक्त केंद्र से संपर्क करें। अंतिम दाता पात्रता और रक्त संगतता की जाँच केवल अधिकृत रक्त केंद्र के विशेषज्ञ करते हैं।',
    footer: {
      tagline: 'हर एक जुड़ाव किसी का जीवन बदल सकता है।',
      emergencyLine: 'राष्ट्रीय आपातकाल: 112 · एम्बुलेंस: 108 · हेल्पलाइन: 104',
      rights: 'LifeLink स्वैच्छिक रक्तदाता नेटवर्क · बेंगलुरु, कर्नाटक, भारत।',
    },
  },
};
