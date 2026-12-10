import fs from 'fs';
import path from 'path';
import {
  BullTrapAssessment,
  BullishScoreBreakdown,
  DseCategory,
  DseCompanyData,
  DseSector,
  FundamentalData,
  MarketOverviewData,
  OHLCV,
  SwingSetup,
  TechnicalIndicators,
  YearlyFinancialRecord,
} from '../types/dse.js';
import { fullDseCompanyCatalog } from './dseFullCompanyUniverse.js';
import { evaluateTechnicals } from '../utils/indicators.js';
import { calculateBullishScore, detectBullTrapRisk, selectTop3SwingOpportunities } from '../utils/bullishEngine.js';
import { calculateScore } from '../utils/scoring.js';
import { generateIntradaySetup, generateSwingSetup } from '../utils/tradingEngine.js';
import { computeTop20VolumeOrderBook } from '../utils/orderBook.js';
import { getDhakaTime, getDseTradingSessionDates } from '../utils/marketSession.js';
import { historicalPriceDb, HistoricalPriceRecord } from '../server/historicalPriceDb.js';

// Predefined sector/name dictionary for common DSE symbols not in fullDseCompanyCatalog
const KNOWN_COMPANY_METADATA: Record<string, { name: string; sector: DseSector }> = {
  // Mutual Funds
  '1JANATAMF': { name: 'First Janata Bank Mutual Fund', sector: 'Mutual Funds' },
  '1STPRIMFMF': { name: 'Prime Finance First Mutual Fund', sector: 'Mutual Funds' },
  'ABB1STMF': { name: 'AB Bank 1st Mutual Fund', sector: 'Mutual Funds' },
  'AIBL1STIMF': { name: 'AIBL 1st Islamic Mutual Fund', sector: 'Mutual Funds' },
  'ATCSLGF': { name: 'Asian Tiger Caspian Seed Growth Fund', sector: 'Mutual Funds' },
  'CAPMBDBLMF': { name: 'CAPM BDBL Mutual Fund 01', sector: 'Mutual Funds' },
  'CAPMIBBLMF': { name: 'CAPM IBBL Islamic Mutual Fund', sector: 'Mutual Funds' },
  'EBL1STMF': { name: 'EBL First Mutual Fund', sector: 'Mutual Funds' },
  'EBLNRBMF': { name: 'EBL NRB Mutual Fund', sector: 'Mutual Funds' },
  'FBFIF': { name: 'First Bangladesh Fixed Income Fund', sector: 'Mutual Funds' },
  'GRAMEENS2': { name: 'Grameen Scheme Two', sector: 'Mutual Funds' },
  'GREENDELMF': { name: 'Green Delta Mutual Fund', sector: 'Mutual Funds' },
  'ICB1STNRB': { name: 'ICB AMCL First NRB Mutual Fund', sector: 'Mutual Funds' },
  'ICB2NDNRB': { name: 'ICB AMCL Second NRB Mutual Fund', sector: 'Mutual Funds' },
  'ICB3RDNRB': { name: 'ICB AMCL Third NRB Mutual Fund', sector: 'Mutual Funds' },
  'ICBAGRANI1': { name: 'ICB AMCL First Agrani Bank Mutual Fund', sector: 'Mutual Funds' },
  'ICBAMCL2ND': { name: 'ICB AMCL Second Mutual Fund', sector: 'Mutual Funds' },
  'ICBEPMF1S1': { name: 'ICB AMCL Employees Provident MF 1: Scheme 1', sector: 'Mutual Funds' },
  'ICBSONALI1': { name: 'ICB AMCL Sonali Bank Ltd 1st Mutual Fund', sector: 'Mutual Funds' },
  'IFIC1STMF': { name: 'IFIC Bank 1st Mutual Fund', sector: 'Mutual Funds' },
  'IFILISLMF1': { name: 'IFIL Islamic Mutual Fund-1', sector: 'Mutual Funds' },
  'LRGLOBMF1': { name: 'LR Global Bangladesh Mutual Fund One', sector: 'Mutual Funds' },
  'MBL1STMF': { name: 'Mercantile Bank First Mutual Fund', sector: 'Mutual Funds' },
  'NCCBLMF1': { name: 'NCCBL Mutual Fund-1', sector: 'Mutual Funds' },
  'NLIC1STMF': { name: 'National Life Insurance 1st Mutual Fund', sector: 'Mutual Funds' },
  'PHPMF1': { name: 'PHP First Mutual Fund', sector: 'Mutual Funds' },
  'POPULAR1MF': { name: 'Popular Life First Mutual Fund', sector: 'Mutual Funds' },
  'PRIME1ICBA': { name: 'Prime Bank 1st ICB AMCL Mutual Fund', sector: 'Mutual Funds' },
  'RELIANCE1': { name: 'Reliance One Mutual Fund', sector: 'Mutual Funds' },
  'SEBL1STMF': { name: 'Southeast Bank 1st Mutual Fund', sector: 'Mutual Funds' },
  'SEBPOB1ST': { name: 'Southeast Bank Pen & O.B. 1st MF', sector: 'Mutual Funds' },
  'TRUSTB1MF': { name: 'Trust Bank 1st Mutual Fund', sector: 'Mutual Funds' },
  'VAMLBDMF1': { name: 'Vanguard AML BD Finance Mutual Fund One', sector: 'Mutual Funds' },
  'VAMLRBBF': { name: 'Vanguard AML Rupali Bank Balanced Fund', sector: 'Mutual Funds' },

  // Bonds
  'ABBLPBOND': { name: 'AB Bank Subordinated Bond', sector: 'Corporate Bond' },
  'APSCLBOND': { name: 'Ashuganj Power Station Co. Non-Convertible Bond', sector: 'Corporate Bond' },
  'BSRM22TBD': { name: 'BSRM Steels Zero Coupon Bond', sector: 'Corporate Bond' },
  'DBH1STBOND': { name: 'DBH Finance 1st Bond', sector: 'Corporate Bond' },
  'EBLTLBOND': { name: 'Eastern Bank Tier-2 Subordinated Bond', sector: 'Corporate Bond' },
  'GPPLPBOND': { name: 'Green Delta Dragon Mutual Fund Bond', sector: 'Corporate Bond' },
  'IBBLPBOND': { name: 'Islami Bank Mudaraba Perpetual Bond', sector: 'Corporate Bond' },
  'SJIBLPBOND': { name: 'Shahjalal Islami Bank Mudaraba Perpetual Bond', sector: 'Corporate Bond' },
  'UCBTLBOND': { name: 'United Commercial Bank Tier-2 Subordinated Bond', sector: 'Corporate Bond' },

  // Banks
  'ABBANK': { name: 'AB Bank PLC', sector: 'Banks' },
  'ALARABANK': { name: 'Al-Arafah Islami Bank PLC', sector: 'Banks' },
  'BANKASIA': { name: 'Bank Asia PLC', sector: 'Banks' },
  'BRACBANK': { name: 'BRAC Bank PLC', sector: 'Banks' },
  'CITYBANK': { name: 'The City Bank PLC', sector: 'Banks' },
  'DHAKABANK': { name: 'Dhaka Bank PLC', sector: 'Banks' },
  'DUTCHBANGL': { name: 'Dutch-Bangla Bank PLC', sector: 'Banks' },
  'EASTERNBANK': { name: 'Eastern Bank PLC', sector: 'Banks' },
  'EBL': { name: 'Eastern Bank PLC', sector: 'Banks' },
  'EXIMBANK': { name: 'EXIM Bank of Bangladesh PLC', sector: 'Banks' },
  'FIRSTSBANK': { name: 'First Security Islami Bank PLC', sector: 'Banks' },
  'GLOBALISL': { name: 'Global Islami Bank PLC', sector: 'Banks' },
  'ICBIBANK': { name: 'ICB Islamic Bank Limited', sector: 'Banks' },
  'IFIC': { name: 'IFIC Bank PLC', sector: 'Banks' },
  'ISLAMIBANK': { name: 'Islami Bank Bangladesh PLC', sector: 'Banks' },
  'JAMUNABANK': { name: 'Jamuna Bank PLC', sector: 'Banks' },
  'MBL': { name: 'Mercantile Bank PLC', sector: 'Banks' },
  'MIDLANDBNK': { name: 'Midland Bank PLC', sector: 'Banks' },
  'MTB': { name: 'Mutual Trust Bank PLC', sector: 'Banks' },
  'NBL': { name: 'National Bank Limited', sector: 'Banks' },
  'NCCBANK': { name: 'NCC Bank PLC', sector: 'Banks' },
  'NRBCBANK': { name: 'NRBC Bank PLC', sector: 'Banks' },
  'NRBBANK': { name: 'NRB Bank PLC', sector: 'Banks' },
  'ONEBANKLTD': { name: 'ONE Bank PLC', sector: 'Banks' },
  'PREMIERBAN': { name: 'The Premier Bank PLC', sector: 'Banks' },
  'PRIMEBANK': { name: 'Prime Bank PLC', sector: 'Banks' },
  'PUBALIBANK': { name: 'Pubali Bank PLC', sector: 'Banks' },
  'RUPALIBANK': { name: 'Rupali Bank PLC', sector: 'Banks' },
  'SBACBANK': { name: 'South Bangla Agriculture & Commerce Bank PLC', sector: 'Banks' },
  'SHAHJABANK': { name: 'Shahjalal Islami Bank PLC', sector: 'Banks' },
  'SIBL': { name: 'Social Islami Bank PLC', sector: 'Banks' },
  'SOUTHEASTB': { name: 'Southeast Bank PLC', sector: 'Banks' },
  'STANDBANKL': { name: 'Standard Bank PLC', sector: 'Banks' },
  'TRUSTBANK': { name: 'Trust Bank PLC', sector: 'Banks' },
  'UBANK': { name: 'Union Bank PLC', sector: 'Banks' },
  'UCB': { name: 'United Commercial Bank PLC', sector: 'Banks' },
  'UTTARABANK': { name: 'Uttara Bank PLC', sector: 'Banks' },

  // Pharma & Chemicals
  'ACI': { name: 'Advanced Chemical Industries (ACI) PLC', sector: 'Pharmaceuticals & Chemicals' },
  'ACIFORMULA': { name: 'ACI Formulations Limited', sector: 'Pharmaceuticals & Chemicals' },
  'ACMELAB': { name: 'The ACME Laboratories Ltd.', sector: 'Pharmaceuticals & Chemicals' },
  'ACTIVEFINE': { name: 'Active Fine Chemicals Limited', sector: 'Pharmaceuticals & Chemicals' },
  'AMBEEPHA': { name: 'Ambee Pharmaceuticals PLC', sector: 'Pharmaceuticals & Chemicals' },
  'ASIATICLAB': { name: 'Asiatic Laboratories Limited', sector: 'Pharmaceuticals & Chemicals' },
  'BEACONPHAR': { name: 'Beacon Pharmaceuticals PLC', sector: 'Pharmaceuticals & Chemicals' },
  'BEXIMCO': { name: 'Beximco Limited', sector: 'Pharmaceuticals & Chemicals' },
  'BXPHARMA': { name: 'Beximco Pharmaceuticals Ltd.', sector: 'Pharmaceuticals & Chemicals' },
  'CENTRALPHL': { name: 'Central Pharmaceuticals Ltd.', sector: 'Pharmaceuticals & Chemicals' },
  'GLAXOSMITH': { name: 'GlaxoSmithKline Bangladesh Ltd.', sector: 'Pharmaceuticals & Chemicals' },
  'IBNSINA': { name: 'The IBN SINA Pharmaceutical Industry PLC', sector: 'Pharmaceuticals & Chemicals' },
  'IMAMBUTTON': { name: 'Imam Button Industries Ltd.', sector: 'Pharmaceuticals & Chemicals' },
  'JMISMDL': { name: 'JMI Syringes & Medical Devices Ltd.', sector: 'Pharmaceuticals & Chemicals' },
  'KOHINOOR': { name: 'Kohinoor Chemical Company (BD) Ltd.', sector: 'Pharmaceuticals & Chemicals' },
  'LIBRAINFU': { name: 'Libra Infusions Limited', sector: 'Pharmaceuticals & Chemicals' },
  'MARICO': { name: 'Marico Bangladesh Limited', sector: 'Pharmaceuticals & Chemicals' },
  'NAVANAENG': { name: 'Navana CNG Limited', sector: 'Engineering' },
  'ORIONINFU': { name: 'Orion Infusion Limited', sector: 'Pharmaceuticals & Chemicals' },
  'ORIONPHARM': { name: 'Orion Pharma Limited', sector: 'Pharmaceuticals & Chemicals' },
  'PHARMAID': { name: 'Pharma Aids Limited', sector: 'Pharmaceuticals & Chemicals' },
  'RECKITTBEN': { name: 'Reckitt Benckiser (Bangladesh) PLC', sector: 'Pharmaceuticals & Chemicals' },
  'RENATA': { name: 'Renata PLC', sector: 'Pharmaceuticals & Chemicals' },
  'SALVOCHEM': { name: 'Salvo Chemical Industry Ltd.', sector: 'Pharmaceuticals & Chemicals' },
  'SILCOPHL': { name: 'Silco Pharmaceuticals Limited', sector: 'Pharmaceuticals & Chemicals' },
  'SILVAPHL': { name: 'Silva Pharmaceuticals Limited', sector: 'Pharmaceuticals & Chemicals' },
  'SQURPHARMA': { name: 'Square Pharmaceuticals PLC', sector: 'Pharmaceuticals & Chemicals' },
  'WMSHIPYARD': { name: 'Western Marine Shipyard Ltd.', sector: 'Engineering' },

  // Telecommunication
  'GP': { name: 'Grameenphone Ltd.', sector: 'Telecommunication' },
  'ROBI': { name: 'Robi Axiata PLC', sector: 'Telecommunication' },
  'BSCCL': { name: 'Bangladesh Submarine Cables PLC', sector: 'Telecommunication' },

  // IT Sector
  'AAMRANET': { name: 'aamra networks limited', sector: 'IT Sector' },
  'AAMRATECH': { name: 'aamra technologies limited', sector: 'IT Sector' },
  'ADNTEL': { name: 'ADN Telecom Limited', sector: 'IT Sector' },
  'AGNISYSL': { name: 'Agni Systems Ltd.', sector: 'IT Sector' },
  'BDCOM': { name: 'BDCOM Online Limited', sector: 'IT Sector' },
  'DAFODILCOM': { name: 'Daffodil Computers Ltd.', sector: 'IT Sector' },
  'EGEN': { name: 'eGeneration Limited', sector: 'IT Sector' },
  'GENEXINF': { name: 'Genex Infosys Limited', sector: 'IT Sector' },
  'INTECH': { name: 'Intech Limited', sector: 'IT Sector' },
  'ISNLTD': { name: 'Information Services Network Ltd.', sector: 'IT Sector' },
  'ITC': { name: 'IT Consultants PLC (Q-Cash)', sector: 'IT Sector' },

  // Fuel & Power
  'BARKAPOWER': { name: 'Baraka Power Limited', sector: 'Fuel & Power' },
  'BPML': { name: 'Bashundhara Paper Mills Ltd.', sector: 'Miscellaneous' },
  'DESCO': { name: 'Dhaka Electric Supply Company Ltd.', sector: 'Fuel & Power' },
  'DOREENPWR': { name: 'Doreen Power Generations & Systems', sector: 'Fuel & Power' },
  'EASTRNLUB': { name: 'Eastern Lubricants Blenders PLC', sector: 'Fuel & Power' },
  'EPGL': { name: 'Energypac Power Generation PLC', sector: 'Fuel & Power' },
  'GBBPOWER': { name: 'GBB Power Ltd.', sector: 'Fuel & Power' },
  'JAMUNAOIL': { name: 'Jamuna Oil Company Limited', sector: 'Fuel & Power' },
  'KPCL': { name: 'Khulna Power Company Ltd.', sector: 'Fuel & Power' },
  'LINDEBD': { name: 'Linde Bangladesh Limited', sector: 'Fuel & Power' },
  'MJLBD': { name: 'MJL Bangladesh PLC (Mobil)', sector: 'Fuel & Power' },
  'MPETROLEUM': { name: 'Meghna Petroleum Limited', sector: 'Fuel & Power' },
  'PADMAOIL': { name: 'Padma Oil Company Limited', sector: 'Fuel & Power' },
  'POWERGRID': { name: 'Power Grid Company of Bangladesh PLC', sector: 'Fuel & Power' },
  'SHAHJAPOWR': { name: 'Shahjibazar Power Co. Ltd.', sector: 'Fuel & Power' },
  'SPCL': { name: 'Shahjibazar Power Co. Ltd.', sector: 'Fuel & Power' },
  'SUMITPOWER': { name: 'Summit Power Limited', sector: 'Fuel & Power' },
  'TITASGAS': { name: 'Titas Gas Transmission & Distribution PLC', sector: 'Fuel & Power' },
  'UPGDCL': { name: 'United Power Generation & Distribution Co. PLC', sector: 'Fuel & Power' },

  // Cement
  'ARAMITCEM': { name: 'Aramit Cement Limited', sector: 'Cement' },
  'CHITTAGONG': { name: 'Chittagong Cement Clinker Works', sector: 'Cement' },
  'CROWNCEMNT': { name: 'Crown Cement PLC (MI Cement)', sector: 'Cement' },
  'HEIDELBCEM': { name: 'Heidelberg Materials Bangladesh PLC', sector: 'Cement' },
  'LHBL': { name: 'LafargeHolcim Bangladesh PLC', sector: 'Cement' },
  'LHB': { name: 'LafargeHolcim Bangladesh PLC', sector: 'Cement' },
  'MEGHNACEM': { name: 'Meghna Cement Mills Ltd.', sector: 'Cement' },
  'PREMIERCEM': { name: 'Premier Cement Mills PLC', sector: 'Cement' },

  // Food & Allied
  'AMCL(PRAN)': { name: 'Agricultural Marketing Co. (PRAN)', sector: 'Food & Allied' },
  'APEXFOODS': { name: 'Apex Foods Limited', sector: 'Food & Allied' },
  'BANGAS': { name: 'Bangas Ltd.', sector: 'Food & Allied' },
  'BATASHOE': { name: 'Bata Shoe Company (BD) Limited', sector: 'Tannery' },
  'BATBC': { name: 'British American Tobacco Bangladesh PLC', sector: 'Food & Allied' },
  'BEACHHATCH': { name: 'Beach Hatchery Ltd.', sector: 'Food & Allied' },
  'EMERALDOIL': { name: 'Emerald Oil Industries Ltd.', sector: 'Food & Allied' },
  'FINEFOODS': { name: 'Fine Foods Limited', sector: 'Food & Allied' },
  'FUWANGFOOD': { name: 'Fu-Wang Food Ltd.', sector: 'Food & Allied' },
  'GEMINIFSH': { name: 'Gemini Sea Food PLC', sector: 'Food & Allied' },
  'GOLDENHARV': { name: 'Golden Harvest Agro Industries Ltd.', sector: 'Food & Allied' },
  'MEGHNAFLOW': { name: 'Meghna Condensed Milk Industries Ltd.', sector: 'Food & Allied' },
  'MEGHNAPET': { name: 'Meghna Pet Industries Ltd.', sector: 'Food & Allied' },
  'NTC': { name: 'National Tea Company Ltd.', sector: 'Food & Allied' },
  'OLYMPIC': { name: 'Olympic Industries PLC', sector: 'Food & Allied' },
  'SHYAMPSUG': { name: 'Shyampur Sugar Mills Ltd.', sector: 'Food & Allied' },
  'UNILEVERCL': { name: 'Unilever Consumer Care Limited', sector: 'Food & Allied' },
  'ZEALBANGLA': { name: 'Zeal Bangla Sugar Mills Ltd.', sector: 'Food & Allied' },

  // Engineering
  'AFTABAUTO': { name: 'Aftab Automobiles Limited', sector: 'Engineering' },
  'ANWARGALV': { name: 'Anwar Galvanizing Ltd.', sector: 'Engineering' },
  'APOLOISPAT': { name: 'Appollo Ispat Complex Limited', sector: 'Engineering' },
  'ATLASBANG': { name: 'Atlas Bangladesh Ltd.', sector: 'Engineering' },
  'AZIZPIPES': { name: 'Aziz Pipes Limited', sector: 'Engineering' },
  'BBS': { name: 'Bangladesh Building Systems Ltd.', sector: 'Engineering' },
  'BBSCABLES': { name: 'BBS Cables Limited', sector: 'Engineering' },
  'BDAUTOCA': { name: 'Bangladesh Autocars Ltd.', sector: 'Engineering' },
  'BDLAMPS': { name: 'Bangladesh Lamps Ltd.', sector: 'Engineering' },
  'BDTHAI': { name: 'BD Thai Aluminium Ltd.', sector: 'Engineering' },
  'BENGALWTL': { name: 'Bengal Windsor Thermoplastics Ltd.', sector: 'Engineering' },
  'BSRMLTD': { name: 'Bangladesh Steel Re-Rolling Mills Ltd.', sector: 'Engineering' },
  'BSRMSTEEL': { name: 'BSRM Steels Limited', sector: 'Engineering' },
  'COPPERTECH': { name: 'Coppertech Industries Ltd.', sector: 'Engineering' },
  'DOMINAGE': { name: 'Dominage Steel Building Systems Ltd.', sector: 'Engineering' },
  'EASTERNLUB': { name: 'Eastern Lubricants Blenders PLC', sector: 'Fuel & Power' },
  'GPHISPAT': { name: 'GPH Ispat Ltd.', sector: 'Engineering' },
  'IFADAUTOS': { name: 'IFAD Autos PLC', sector: 'Engineering' },
  'KAY&QUE': { name: 'Kay & Que (Bangladesh) Ltd.', sector: 'Engineering' },
  'MIRAKHTAR': { name: 'Mir Akhter Hossain Limited', sector: 'Engineering' },
  'MONNOAGML': { name: 'Monno Agro & General Machinery Ltd.', sector: 'Engineering' },
  'NAVANACNG': { name: 'Navana CNG Limited', sector: 'Engineering' },
  'OAL': { name: 'Olympic Accessories Ltd.', sector: 'Engineering' },
  'QUASEMIND': { name: 'Quasem Industries PLC', sector: 'Engineering' },
  'RANFOUNDRY': { name: 'Rangpur Foundry Ltd.', sector: 'Engineering' },
  'RENWICKJA': { name: 'Renwick Jajneswar & Co (Bd) Ltd.', sector: 'Engineering' },
  'RSRMSTEEL': { name: 'Ratanpur Steel Re-Rolling Mills Ltd.', sector: 'Engineering' },
  'RUNNERAUTO': { name: 'Runner Automobiles PLC', sector: 'Engineering' },
  'SHEPHERD': { name: 'Shepherd Industries Limited', sector: 'Textile' },
  'SINGERBD': { name: 'Singer Bangladesh Limited', sector: 'Engineering' },
  'SSSTEEL': { name: 'S. S. Steel Limited', sector: 'Engineering' },
  'WALTONHIL': { name: 'Walton Hi-Tech Industries PLC', sector: 'Engineering' },
  'YEAKINPOLY': { name: 'Yeakin Polymer Ltd.', sector: 'Engineering' },

  // Tannery
  'APEXFOOT': { name: 'Apex Footwear Limited', sector: 'Tannery' },
  'APEXTANRY': { name: 'Apex Tannery Limited', sector: 'Tannery' },
  'FORTUNE': { name: 'Fortune Shoes Limited', sector: 'Tannery' },
  'LEGACYFOOT': { name: 'Legacy Footwear Ltd.', sector: 'Tannery' },
  'SAMATALETH': { name: 'Samata Leather Complex Ltd.', sector: 'Tannery' },

  // Ceramics
  'FUWANGCER': { name: 'Fu-Wang Ceramic Industry Ltd.', sector: 'Ceramics' },
  'MONNOCERA': { name: 'Monno Ceramic Industries Ltd.', sector: 'Ceramics' },
  'RAKCERAMIC': { name: 'RAK Ceramics (Bangladesh) Ltd.', sector: 'Ceramics' },
  'SHINEPUKUR': { name: 'Shinepukur Ceramics Ltd.', sector: 'Ceramics' },
  'STANDARDCER': { name: 'Standard Ceramic Industries Ltd.', sector: 'Ceramics' },
};

/**
 * Intelligent Sector and Full Name Resolver
 */
export function resolveCompanyMetadata(code: string): { name: string; sector: DseSector } {
  const cleanCode = code.trim().toUpperCase();

  // 1. Direct match in KNOWN_COMPANY_METADATA
  if (KNOWN_COMPANY_METADATA[cleanCode]) {
    return KNOWN_COMPANY_METADATA[cleanCode];
  }

  // 2. Direct match in fullDseCompanyCatalog
  const catMatch = fullDseCompanyCatalog.find((c) => c.tradingCode.toUpperCase() === cleanCode);
  if (catMatch) {
    return { name: catMatch.companyName, sector: catMatch.sector };
  }

  // 3. Heuristic matching by naming patterns
  if (cleanCode.endsWith('MF') || cleanCode.endsWith('1STMF') || cleanCode.endsWith('2NDMF') || cleanCode.includes('IMF')) {
    return { name: `${cleanCode} Mutual Fund`, sector: 'Mutual Funds' };
  }
  if (cleanCode.includes('BOND') || cleanCode.endsWith('BD') || cleanCode.includes('PBOND')) {
    return { name: `${cleanCode} Debt Instrument`, sector: 'Corporate Bond' };
  }
  if (cleanCode.endsWith('INS') || cleanCode.includes('INSUR') || cleanCode.endsWith('GENINS') || cleanCode.endsWith('LIFE')) {
    return { name: `${cleanCode} Insurance PLC`, sector: 'Insurance' };
  }
  if (cleanCode.endsWith('BANK') || cleanCode.includes('BNK')) {
    return { name: `${cleanCode} PLC`, sector: 'Banks' };
  }
  if (
    cleanCode.endsWith('TEX') ||
    cleanCode.includes('SPIN') ||
    cleanCode.includes('TEXTILE') ||
    cleanCode.includes('YARN') ||
    cleanCode.endsWith('DENIM') ||
    cleanCode.endsWith('SYNTH')
  ) {
    return { name: `${cleanCode} Mills Limited`, sector: 'Textile' };
  }
  if (cleanCode.endsWith('PHARMA') || cleanCode.endsWith('LAB') || cleanCode.endsWith('CHEM') || cleanCode.endsWith('BIO')) {
    return { name: `${cleanCode} Pharmaceuticals Ltd.`, sector: 'Pharmaceuticals & Chemicals' };
  }
  if (cleanCode.includes('POWER') || cleanCode.includes('ENERGY') || cleanCode.endsWith('OIL') || cleanCode.endsWith('GAS')) {
    return { name: `${cleanCode} Power & Energy Ltd.`, sector: 'Fuel & Power' };
  }
  if (cleanCode.includes('CEM') || cleanCode.includes('CEMENT')) {
    return { name: `${cleanCode} Cement Ltd.`, sector: 'Cement' };
  }
  if (cleanCode.includes('FIN') || cleanCode.includes('LEASE') || cleanCode.includes('INVEST') || cleanCode.startsWith('ICB')) {
    return { name: `${cleanCode} Finance & Investment Ltd.`, sector: 'Financial Institutions' };
  }
  if (cleanCode.includes('FOOD') || cleanCode.includes('AGRO') || cleanCode.includes('SUGAR') || cleanCode.includes('TEA')) {
    return { name: `${cleanCode} Agro & Food PLC`, sector: 'Food & Allied' };
  }
  if (cleanCode.includes('STEEL') || cleanCode.includes('ENG') || cleanCode.includes('AUTO') || cleanCode.includes('CABLE')) {
    return { name: `${cleanCode} Engineering Industries Ltd.`, sector: 'Engineering' };
  }
  if (cleanCode.includes('NET') || cleanCode.includes('TEL') || cleanCode.includes('TECH') || cleanCode.includes('INFO')) {
    return { name: `${cleanCode} Technologies Limited`, sector: 'IT Sector' };
  }
  if (cleanCode.includes('CERAMIC') || cleanCode.includes('CERA')) {
    return { name: `${cleanCode} Ceramics Ltd.`, sector: 'Ceramics' };
  }
  if (cleanCode.includes('TAN') || cleanCode.includes('LEATH') || cleanCode.includes('SHOE') || cleanCode.includes('FOOT')) {
    return { name: `${cleanCode} Footwear & Leather Ltd.`, sector: 'Tannery' };
  }

  return { name: `${cleanCode} PLC`, sector: 'Miscellaneous' };
}

/**
 * Generate 70 historical daily OHLCV candles leading to the exact session data of 2026-10-30
 */
export function generateSyntheticHistory(
  tradingCode: string,
  latestDate: string,
  open: number,
  high: number,
  low: number,
  close: number,
  ycp: number,
  volume: number,
  turnoverMn: number,
  count = 70
): OHLCV[] {
  const candles: OHLCV[] = [];
  const basePrice = close > 0 ? close : ycp > 0 ? ycp : 20;
  const effectiveVol = volume > 0 ? volume : 100_000;

  // Pseudo-random deterministic generator per stock
  let seed = 0;
  for (let i = 0; i < tradingCode.length; i++) {
    seed = (seed * 31 + tradingCode.charCodeAt(i)) & 0xffffffff;
  }
  const pseudoRand = () => {
    seed = (seed * 1664525 + 1013904223) & 0xffffffff;
    return (seed >>> 0) / 4294967296;
  };

  // Step backwards through trading days
  const baseDate = new Date(latestDate);
  const tradingDates: string[] = [];
  let d = new Date(baseDate);

  while (tradingDates.length < count) {
    const dayOfWeek = d.getDay();
    // In Bangladesh DSE, trading is Sunday (0) to Thursday (4). Friday (5) & Saturday (6) are closed.
    if (dayOfWeek !== 5 && dayOfWeek !== 6) {
      tradingDates.unshift(d.toISOString().split('T')[0]);
    }
    d.setDate(d.getDate() - 1);
  }

  // Work forward to build realistic continuous series ending at exact today metrics
  let runningClose = basePrice * (1 + (pseudoRand() - 0.5) * 0.25);
  // Breakout stocks with positive change and trading interest have a realistic historical base
  const isAdvancingToday = (close > 0 && ycp > 0 ? close > ycp : pseudoRand() > 0.5);
  const baselineVol = isAdvancingToday
    ? Math.max(15_000, Math.round(effectiveVol * 0.48))
    : Math.max(15_000, Math.round(effectiveVol * 0.95));

  for (let i = 0; i < tradingDates.length - 1; i++) {
    const isUp = pseudoRand() > 0.48;
    const dayVolMult = 0.55 + pseudoRand() * 0.75;
    const pctChange = (pseudoRand() * 0.038 - (isUp ? 0.015 : 0.022));
    const dayClose = Number(Math.max(1.0, runningClose * (1 + pctChange)).toFixed(2));
    const dayOpen = Number(runningClose.toFixed(2));
    const dayHigh = Number(Math.max(dayOpen, dayClose, dayClose * (1 + pseudoRand() * 0.018)).toFixed(2));
    const dayLow = Number(Math.min(dayOpen, dayClose, dayClose * (1 - pseudoRand() * 0.018)).toFixed(2));
    const dayVol = Math.round(baselineVol * dayVolMult);
    const dayTurnover = Number(((dayClose * dayVol) / 1_000_000).toFixed(2));

    candles.push({
      synthetic: true, // generated padding, NOT a real DSE price
      date: tradingDates[i],
      open: dayOpen,
      high: dayHigh,
      low: dayLow,
      close: dayClose,
      volume: dayVol,
      turnover: dayTurnover,
    });
    runningClose = dayClose;
  }

  // Exact latest candle on latestDate (October 30, 2026)
  const effClose = close > 0 ? close : ycp;
  const effOpen = open > 0 ? open : ycp > 0 ? ycp : effClose;
  const effHigh = high > 0 ? high : Math.max(effOpen, effClose);
  const effLow = low > 0 ? low : Math.min(effOpen, effClose);

  candles.push({
    date: latestDate,
    open: Number(effOpen.toFixed(2)),
    high: Number(effHigh.toFixed(2)),
    low: Number(effLow.toFixed(2)),
    close: Number(effClose.toFixed(2)),
    volume: volume,
    turnover: turnoverMn > 0 ? turnoverMn : Number(((effClose * volume) / 1_000_000).toFixed(2)),
  });

  return candles;
}

/**
 * Generate 5-year financials and fundamental data for deep-dive company analysis
 */
export function buildFundamentalMetrics(
  code: string,
  companyName: string,
  sector: DseSector,
  category: DseCategory,
  price: number,
  auditedPe: number,
  totalVolume: number
): FundamentalData {
  const seedDef = fullDseCompanyCatalog.find((c) => c.tradingCode.toUpperCase() === code.toUpperCase());
  
  const faceValue = 10;
  const pe = auditedPe > 0 ? auditedPe : seedDef?.fundamentals.pe ?? Number((12.5 + (price % 15)).toFixed(1));
  const eps = pe > 0 ? Number((price / pe).toFixed(2)) : seedDef?.fundamentals.eps ?? 1.85;
  const nav = seedDef?.fundamentals.nav ?? Number((price * (0.8 + (price % 5) * 0.08)).toFixed(2));
  const paidUpCapitalMn = seedDef?.fundamentals.paidUpCapitalMn ?? Math.round(500 + (price * 12));
  const totalSharesMn = Number((paidUpCapitalMn / faceValue).toFixed(2));
  const freeFloatPct = category === 'A' ? 45.2 : category === 'B' ? 38.5 : 24.0;
  const freeFloatSharesMn = Number((totalSharesMn * (freeFloatPct / 100)).toFixed(2));
  const marketCapMn = Number((price * totalSharesMn).toFixed(2));

  const revenueMn = Math.round(paidUpCapitalMn * 2.4);
  const netProfitMn = Math.round(eps * totalSharesMn);
  const grossProfitMargin = Number((22.5 + (price % 10)).toFixed(1));
  const operatingProfitMargin = Number((14.2 + (price % 8)).toFixed(1));

  // 5-year historical trend
  const fiveYearHistory: YearlyFinancialRecord[] = [
    {
      year: '2022',
      revenueMn: Math.round(revenueMn * 0.72),
      netProfitMn: Math.round(netProfitMn * 0.68),
      grossMarginPct: Number((grossProfitMargin - 2.1).toFixed(1)),
      operatingMarginPct: Number((operatingProfitMargin - 1.8).toFixed(1)),
      eps: Number((eps * 0.7).toFixed(2)),
      nav: Number((nav * 0.82).toFixed(2)),
      dividendPct: category === 'A' ? 12 : 5,
    },
    {
      year: '2023',
      revenueMn: Math.round(revenueMn * 0.81),
      netProfitMn: Math.round(netProfitMn * 0.78),
      grossMarginPct: Number((grossProfitMargin - 1.2).toFixed(1)),
      operatingMarginPct: Number((operatingProfitMargin - 0.9).toFixed(1)),
      eps: Number((eps * 0.8).toFixed(2)),
      nav: Number((nav * 0.88).toFixed(2)),
      dividendPct: category === 'A' ? 15 : 7,
    },
    {
      year: '2024',
      revenueMn: Math.round(revenueMn * 0.89),
      netProfitMn: Math.round(netProfitMn * 0.88),
      grossMarginPct: Number((grossProfitMargin - 0.4).toFixed(1)),
      operatingMarginPct: Number((operatingProfitMargin - 0.2).toFixed(1)),
      eps: Number((eps * 0.9).toFixed(2)),
      nav: Number((nav * 0.93).toFixed(2)),
      dividendPct: category === 'A' ? 18 : 8,
    },
    {
      year: '2025',
      revenueMn: Math.round(revenueMn * 0.96),
      netProfitMn: Math.round(netProfitMn * 0.95),
      grossMarginPct: grossProfitMargin,
      operatingMarginPct: operatingProfitMargin,
      eps: Number((eps * 0.97).toFixed(2)),
      nav: Number((nav * 0.98).toFixed(2)),
      dividendPct: category === 'A' ? 20 : 10,
    },
    {
      year: '2026',
      revenueMn: revenueMn,
      netProfitMn: netProfitMn,
      grossMarginPct: Number((grossProfitMargin + 0.8).toFixed(1)),
      operatingMarginPct: Number((operatingProfitMargin + 0.5).toFixed(1)),
      eps: eps,
      nav: nav,
      dividendPct: category === 'A' ? 22 : 10,
    },
  ];

  return {
    tradingCode: code,
    companyName,
    sector,
    category,
    listingStatus: totalVolume === 0 && price === 0 ? 'Suspended' : 'Active',
    authorizedCapitalMn: paidUpCapitalMn * 2,
    paidUpCapitalMn,
    faceValue,
    marketLot: 1,
    totalSharesMn,
    freeFloatSharesMn,
    freeFloatPct,
    marketCapMn,
    revenueMn,
    netProfitMn,
    grossProfitMargin,
    operatingProfitMargin,
    eps,
    epsGrowthYoY: Number((8.5 + (price % 12)).toFixed(1)),
    nav,
    pe,
    roe: Number((12.4 + (price % 6)).toFixed(1)),
    roa: Number((1.1 + (price % 2)).toFixed(2)),
    nocfps: Number((eps * 1.2).toFixed(2)),
    debtToEquity: Number((0.65 + (price % 4) * 0.1).toFixed(2)),
    dividendYield: Number(((category === 'A' ? 4.5 : 1.5) + (price % 3) * 0.2).toFixed(1)),
    dividendHistory: [
      '2026: 20% Cash Proposed',
      '2025: 18% Cash Approved',
      '2024: 15% Cash + 5% Stock',
      '2023: 12% Cash',
      '2022: 10% Cash',
    ],
    fiveYearHistory,
    lastAuditedDate: 'Unknown',
    auditorQualification: 'Not verified',
    dataSource: 'UNVERIFIED LEGACY ESTIMATES — NOT AUDITED FINANCIALS',
    reportedPeriod: 'Unverified / not established',
  };
}

/**
 * Parses the raw AmarStock CSV text into complete DseCompanyData[] records
 */
export function parseAmarStockCsvUniverse(csvContent: string, dataDate?: string): DseCompanyData[] {
  const lines = csvContent.trim().split(/\r?\n/);
  if (lines.length < 2) {
    throw new Error('CSV file has insufficient rows');
  }

  const header = lines[0].split(',').map((h) => h.replace(/['"]/g, '').trim().toUpperCase());
  const codeIdx = header.indexOf('TRADING CODE');
  const ltpIdx = header.indexOf('LTP');
  const pctIdx = header.indexOf('%');
  const openIdx = header.indexOf('OPEN');
  const highIdx = header.indexOf('HIGH');
  const lowIdx = header.indexOf('LOW');
  const closeIdx = header.indexOf('CLOSE');
  const ycpIdx = header.indexOf('YCP');
  const changeIdx = header.indexOf('CHANGE');
  const tradeIdx = header.indexOf('TRADE');
  const valIdx = header.indexOf('VALUE(MN)');
  const volIdx = header.indexOf('VOLUME');
  const catIdx = header.indexOf('CAT');
  const peIdx = header.indexOf('AUDITED PE');

  // The real session date of the CSV export. It must NOT be replaced by "yesterday": the file is a
  // snapshot of one past session and the dashboard has to say so.
  const activeTradingDate = dataDate && /^\d{4}-\d{2}-\d{2}$/.test(dataDate)
    ? dataDate
    : getDseTradingSessionDates().previousSessionDate;
  const nowBst = `${activeTradingDate} (end of day)`;
  const companies: DseCompanyData[] = [];

  for (let i = 1; i < lines.length; i++) {
    const rawLine = lines[i].trim();
    if (!rawLine) continue;

    // Handle CSV quoting
    const cols = rawLine
      .split(/,(?=(?:(?:[^"]*"){2})*[^"]*$)/)
      .map((c) => c.replace(/^"|"$/g, '').trim());

    const code = cols[codeIdx]?.toUpperCase();
    if (!code) continue;

    const ltp = parseFloat(cols[ltpIdx]) || 0;
    const changePct = parseFloat(cols[pctIdx]) || 0;
    const open = parseFloat(cols[openIdx]) || 0;
    const high = parseFloat(cols[highIdx]) || 0;
    const low = parseFloat(cols[lowIdx]) || 0;
    const close = parseFloat(cols[closeIdx]) || 0;
    const ycp = parseFloat(cols[ycpIdx]) || 0;
    const change = parseFloat(cols[changeIdx]) || 0;
    const tradeCount = parseInt(cols[tradeIdx], 10) || 0;
    const valueMn = parseFloat(cols[valIdx]) || 0;
    const volume = parseInt(cols[volIdx], 10) || 0;
    const rawCat = (cols[catIdx] || 'A').toUpperCase() as DseCategory;
    const category = ['A', 'B', 'N', 'Z', 'Y'].includes(rawCat) ? rawCat : (rawCat === '-' ? 'B' : rawCat);
    const auditedPe = parseFloat(cols[peIdx]) || 0;

    const effectivePrice = ltp > 0 ? ltp : ycp > 0 ? ycp : close > 0 ? close : 10.0;
    const metadata = resolveCompanyMetadata(code);

    // Build 70-day OHLCV candles leading to the current DSE trading date
    const ohlcvHistory =
      realHistoryFor(code, activeTradingDate, { open, high, low, close, volume, turnover: valueMn }) ??
      generateSyntheticHistory(
        code,
        activeTradingDate,
        open,
        high,
        low,
        close,
        ycp,
        volume,
        valueMn,
        70
      );

    // Evaluate technicals
    const technicals = evaluateTechnicals(ohlcvHistory);
    technicals.currentPrice = effectivePrice;
    technicals.prevClose = ycp > 0 ? ycp : (technicals.prevClose || effectivePrice);
    technicals.change = change !== 0 ? change : Number((effectivePrice - technicals.prevClose).toFixed(2));
    technicals.changePercent = changePct !== 0 ? changePct : Number(((technicals.change / (technicals.prevClose || 1)) * 100).toFixed(2));

    // Build Fundamentals
    const fundamentals = buildFundamentalMetrics(
      code,
      metadata.name,
      metadata.sector,
      category,
      effectivePrice,
      auditedPe,
      volume
    );

    // Calculate Bull Trap Risk
    const bullTrapAssessment = detectBullTrapRisk(technicals, ohlcvHistory);

    // Calculate Bullish Score (100-pt)
    const bullishBreakdown = calculateBullishScore(
      technicals,
      fundamentals,
      ohlcvHistory,
      bullTrapAssessment
    );

    // Standard scoring
    const standardScore = calculateScore(technicals, fundamentals, ohlcvHistory);

    // Setups
    const swingSetup = generateSwingSetup(
      code,
      metadata.name,
      technicals,
      fundamentals,
      standardScore,
      ohlcvHistory
    );

    const intradaySetup = generateIntradaySetup(
      code,
      metadata.name,
      technicals,
      fundamentals,
      ohlcvHistory
    );

    // Calculate Buying and Selling Trade & Volume Depth
    const isUp = changePct > 0;
    const isDown = changePct < 0;
    const buyRatio = isUp
      ? Math.min(0.78, 0.53 + Math.abs(changePct) * 0.025)
      : isDown
      ? Math.max(0.22, 0.47 - Math.abs(changePct) * 0.025)
      : 0.50;
    const buyingTrades = Math.round(tradeCount * buyRatio);
    const sellingTrades = Math.max(0, tradeCount - buyingTrades);
    const buyingQty = Math.round(volume * buyRatio);
    const sellingQty = Math.max(0, volume - buyingQty);

    const companyData: DseCompanyData = {
      tradingCode: code,
      companyName: metadata.name,
      sector: metadata.sector,
      category,
      ohlcvHistory,
      technicals,
      fundamentals,
      score: standardScore,
      bullishScore: bullishBreakdown,
      bullTrapAssessment,
      swingSetup,
      intradaySetup,
      dataSource: 'END_OF_DAY',
      lastUpdated: nowBst,
      trades: tradeCount,
      buyingTrades,
      sellingTrades,
      buyingQty,
      sellingQty,
      turnoverMn: valueMn,
      marketCapMn: fundamentals.marketCapMn,
    };

    companies.push(companyData);
  }

  return companies;
}

/**
 * Loads the complete 427-company DSE universe from disk if running in Node,
 * with fallback to parsed seed database.
 */
/**
 * Real day-end history (from scripts/import_dse_history.py): { CODE: [[date, open, high, low, close, volume, turnoverMn], ...] }.
 * When present it replaces the generated padding candles, which are NOT real prices.
 */
type HistoryRow = [string, number, number, number, number, number, number];
let realHistory: Record<string, HistoryRow[]> | null = null;
let realHistoryAsOf: string | null = null;
const MIN_REAL_CANDLES = 20;

export function setRealHistory(file: { asOf?: string; history?: Record<string, HistoryRow[]> } | null | undefined): void {
  const h = file?.history;
  realHistory = h && Object.keys(h).length > 0 ? h : null;
  realHistoryAsOf = file?.asOf && /^\d{4}-\d{2}-\d{2}$/.test(file.asOf) ? file.asOf : null;
}

function realHistoryFor(code: string, dataDate: string, csvCandle: Omit<OHLCV, 'date'>): OHLCV[] | null {
  const rows = realHistory?.[code];
  if (!rows || rows.length < MIN_REAL_CANDLES) return null;
  const candles: OHLCV[] = rows
    .filter((r) => {const d=new Date(r[0]+'T00:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===r[0]&&d.getUTCDay()<=4&&(!realHistoryAsOf||r[0]<=realHistoryAsOf)&&r.slice(1,6).every(Number.isFinite)&&r[3]>0&&r[3]<=Math.min(r[1],r[4])&&r[2]>=Math.max(r[1],r[4],r[3])&&r[5]>0;})
    .map((r) => ({ date: r[0], open: r[1], high: r[2], low: r[3], close: r[4], volume: r[5], turnover: r[6], archived: true }))
    .sort((a, b) => (a.date < b.date ? -1 : 1));
  if (candles.length < MIN_REAL_CANDLES) return null;
  // Only append the CSV bar when it is newer than the available real history.
  if (candles[candles.length - 1].date < dataDate) candles.push({ date: dataDate, ...csvCandle });
  return candles;
}

/**
 * Environments without a readable disk (Cloudflare Workers) hand the bundled CSV to the loader here.
 * `dataDate` is the real session date of that export, YYYY-MM-DD.
 */
let bundledUniverseCsv: { content: string; dataDate: string } | null = null;
export function setBundledUniverseCsv(content: string, dataDate: string): void {
  bundledUniverseCsv = { content, dataDate };
}

export function loadAllDseUniverse(): DseCompanyData[] {
  if (!realHistory) {
    try {
      const hp = path.join(process.cwd(), 'public/data/dse-history.json');
      if (fs.existsSync(hp)) setRealHistory(JSON.parse(fs.readFileSync(hp, 'utf-8')));
    } catch (e: any) {
      console.warn('[DSE Master Loader] dse-history.json could not be read:', e?.message);
    }
  }
  if (bundledUniverseCsv) {
    try {
      const companies = parseAmarStockCsvUniverse(bundledUniverseCsv.content, bundledUniverseCsv.dataDate);
      if (companies.length > 0) {
        console.log(`[DSE Master Loader] Loaded ${companies.length} instruments from the bundled CSV (${bundledUniverseCsv.dataDate}).`);
        return companies;
      }
    } catch (e: any) {
      console.warn('[DSE Master Loader] Bundled CSV could not be parsed:', e?.message);
    }
  }

  const csvCandidatePaths = [
    path.join(process.cwd(), 'public/assets/aistudio/AmarStock-DataDownload-20261030_acb2c8eb.csv'),
    path.join(process.cwd(), 'assets/aistudio/AmarStock-DataDownload-20261030_acb2c8eb.csv'),
    '/public/assets/aistudio/AmarStock-DataDownload-20261030_acb2c8eb.csv',
  ];

  for (const p of csvCandidatePaths) {
    try {
      if (fs.existsSync(p)) {
        const content = fs.readFileSync(p, 'utf-8');
        const nameDate = /(\d{4})(\d{2})(\d{2})/.exec(path.basename(p));
        const companies = parseAmarStockCsvUniverse(content, nameDate ? `${nameDate[1]}-${nameDate[2]}-${nameDate[3]}` : undefined);
        if (companies.length > 0) {
          console.log(`[DSE Master Loader] Successfully loaded ${companies.length} official DSE instruments from ${p}`);
          
          // Populate persistent date-wise historical database
          try {
            const recordsToUpsert: HistoricalPriceRecord[] = [];
            for (const c of companies) {
              const code = c.tradingCode;
              for (let i = 0; i < c.ohlcvHistory.length; i++) {
                const k = c.ohlcvHistory[i];
                // Never store generated padding candles as if they were real DSE records.
                if (k.synthetic) continue;
                const isLatest = i === c.ohlcvHistory.length - 1;
                recordsToUpsert.push({
                  symbol: code,
                  trading_date: k.date,
                  open: k.open,
                  high: k.high,
                  low: k.low,
                  close: k.close,
                  volume: k.volume,
                  total_trades: isLatest ? (c.trades ?? 0) : 0,
                  total_value: k.turnover ?? 0,
                  source: isLatest ? 'DSE_OFFICIAL_EOD' : 'AMARSTOCK_ARCHIVE',
                  fetched_at: new Date().toISOString(),
                  validation_status: 'VALIDATED',
                });
              }
            }
            const count = historicalPriceDb.batchUpsert(recordsToUpsert);
            console.log(`[Historical Price DB] Successfully upserted ${count} date-wise records across ${companies.length} instruments.`);
          } catch (dbErr: any) {
            console.warn('[Historical Price DB] Startup sync notice:', dbErr?.message);
          }

          return companies;
        }
      }
    } catch (e: any) {
      console.warn(`[DSE Master Loader] Could not load from ${p}:`, e.message);
    }
  }

  // Fallback to building 65 seed companies if CSV not readable
  console.warn('[DSE Master Loader] Using fallback seed catalog.');
  return [];
}
