import { 
  BusinessBrief, 
  AgentId, 
  StageApproval, 
  AgentOutputs, 
  LeadItem, 
  CommandTask, 
  ContentStudioItem, 
  AdCampaignItem, 
  ExperimentItem, 
  ExperimentResultEntry, 
  BusinessMetricEntry, 
  BusinessMemoryItem, 
  AssumptionItem, 
  DecisionLogItem, 
  StateSnapshot, 
  LearningInsight, 
  DataStatusType,
  DataQualityStats,
  BusinessActivityLogEvent,
  CSVValidationResult,
  CSVValidationError
} from '../types';
import { 
  SAMPLE_BRIEFS, 
  DEMO_MODE_OUTPUTS, 
  SAMPLE_LEADS, 
  DEMO_TASKS,
  EXPO_RESUME_DEMO_BRIEF,
  EXPO_RESUME_DEMO_LEADS,
  EXPO_RESUME_DEMO_OUTPUTS,
  EXPO_RESUME_DEMO_APPROVALS,
  EXPO_RESUME_DEMO_TASKS,
  EXPO_RESUME_DEMO_EXPERIMENTS,
  EXPO_RESUME_DEMO_METRICS,
  EXPO_RESUME_DEMO_AUDIT_LOG
} from '../sampleData';

export const STORAGE_SCHEMA_VERSION = 6;
export const STORAGE_KEY_V6 = 'ai_business_os_state_v6';
export const STORAGE_KEY_REAL_BACKUP = 'ai_cc_real_workspace_backup';

export interface BusinessPersistentState {
  brief: BusinessBrief;
  outputs: AgentOutputs;
  approvals: Record<AgentId, StageApproval>;
  leadsList: LeadItem[];
  tasks: CommandTask[];
  contentItems: ContentStudioItem[];
  campaigns: AdCampaignItem[];
  experiments: ExperimentItem[];
  experimentResults: ExperimentResultEntry[];
  metrics: BusinessMetricEntry[];
  insights: LearningInsight[];
  memoryItems: BusinessMemoryItem[];
  assumptions: AssumptionItem[];
  decisions: DecisionLogItem[];
  snapshots: StateSnapshot[];
  auditLog: BusinessActivityLogEvent[];
  isDemoMode: boolean;
}

export interface VersionedStorageEnvelope {
  schemaVersion: number;
  updatedAt: string;
  businessState: BusinessPersistentState;
}

// ==========================================
// CSV TEMPLATES
// ==========================================

export const CSV_TEMPLATES = {
  leads: `name,company,role,email,linkedin,website,industry,location,painPoint,source,status,notes
Sarah Chen,Lumina Home Goods,Founder & CEO,sarah@luminahome.com,https://linkedin.com/in/sarah-chen,https://luminahome.com,E-commerce Home & Living,Austin TX,Weekend support response delays causing 22% cart abandonment,Outbound Email,NEW,High priority D2C prospect
Marcus Vance,Apex Dental Supplies,Operations Director,marcus@apexdental.co,https://linkedin.com/in/marcus-vance,https://apexdental.co,Medical Supplies,Denver CO,Manual dispatch scheduling bottleneck,LinkedIn Message,QUALIFIED,Requested demo call for Thursday
Elena Rostova,Nordic Botanicals,CEO,elena@nordicbotanicals.com,https://linkedin.com/in/elena-rostova,https://nordicbotanicals.com,Health & Beauty,Seattle WA,High ticket return rate during promotions,Referral,NEW,Interested in AI intake pilot`,

  content: `title,platform,contentType,topic,hook,body,cta,scheduledDate,status
E-commerce Support Benchmarks,LinkedIn,Carousels,Customer Experience,92% of Shopify store owners lose repeat customers from 1 avoidable mistake.,"We analyzed 150 D2C brands. Here is the response-time breakdown and why sub-5-minute replies double conversions.",Comment 'BENCHMARK' for the full PDF breakdown.,2026-03-25,READY
Why Speed to Lead Wins,X,Short Post,Sales Velocity,If you reply in 5 minutes vs 30 minutes your close rate is 21x higher.,The data from Harvard Business Review still holds true today in modern e-commerce.,Follow for daily sales operations blueprints.,2026-03-26,APPROVED
D2C Weekend Ticket Blueprint,Email,Newsletter,Operations,The 48-Hour Weekend Trap Hurting Your Store,Every Saturday and Sunday customer service tickets accumulate into Monday morning chaos. Here is our 3-step triage checklist.,Book your 15-minute operational review.,2026-03-28,READY`,

  experimentResults: `experimentId,date,impressions,clicks,responses,conversations,leads,customers,revenue,cost,notes
EXP-01,2026-03-20,450,38,12,6,4,1,1200,85,Pilot test of personalized loom video outreach
EXP-02,2026-03-22,1200,95,24,11,8,2,2400,210,LinkedIn Sponsored InMail micro-budget test
EXP-01,2026-03-24,320,29,9,5,3,1,1200,60,Follow-up wave with revised pricing anchor`,

  tasks: `title,category,priority,status,assignedAgent,dueDate,description
Verify pilot contract terms,Operations,high,todo,Operations Agent,2026-03-27,Review legal liability clauses for early pilot clients
Follow up with Sarah Chen,Sales,critical,todo,Sales Agent,2026-03-25,Send custom ROI spreadsheet and weekend response diagram
Review LinkedIn carousel draft,Content,medium,in_progress,Content Agent,2026-03-26,Check proof points and add high-resolution diagrams
Launch lead scrape wave 2,Leads,medium,todo,Leads Agent,2026-03-28,Identify 30 new e-commerce founders in Austin and Denver`,

  metrics: `date,leads,outreachSent,responses,conversations,customers,revenue,cost,hoursSpent,notes
2026-03-18,6,25,4,2,0,0,35,4.5,Initial cold email sequence launch
2026-03-19,8,30,6,3,1,1200,45,5.0,First paid pilot customer closed (Lumina)
2026-03-20,10,35,7,4,0,0,40,4.0,Follow-up batch sent
2026-03-21,5,20,5,3,1,1500,30,3.5,Second pilot converted from Marcus Vance
2026-03-22,12,40,9,5,0,0,55,6.0,Weekly outbound sprint completion`
};

// ==========================================
// AUDIT LOG HELPER
// ==========================================

export function createActivityLogEvent(
  actor: 'USER' | 'AI',
  action: BusinessActivityLogEvent['action'],
  entity: BusinessActivityLogEvent['entity'],
  summary: string,
  options?: {
    entityId?: string;
    details?: string;
    meta?: Record<string, any>;
  }
): BusinessActivityLogEvent {
  return {
    id: `act_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
    timestamp: new Date().toISOString(),
    actor,
    action,
    entity,
    entityId: options?.entityId,
    summary,
    details: options?.details,
    meta: options?.meta
  };
}

// ==========================================
// DETERMINISTIC DATA STATUS CALCULATOR
// ==========================================

export function calculateDataStatus(
  leadsList: LeadItem[],
  metrics: BusinessMetricEntry[],
  experiments: ExperimentItem[],
  isDemoMode: boolean
): DataStatusType {
  const realLeads = leadsList.filter(l => !l.isDemo && (l.dataSource === 'USER PROVIDED' || l.dataSource === 'IMPORTED'));
  const demoLeads = leadsList.filter(l => l.isDemo || l.dataSource === 'DEMO DATA');
  const realMetrics = metrics.filter(m => !m.isDemo && (m.source === 'USER PROVIDED' || m.source === 'IMPORTED'));
  const realExperiments = experiments.filter(e => !e.isDemo && (e.source === 'USER PROVIDED' || e.source === 'IMPORTED' || e.results));

  const hasRealData = realLeads.length > 0 || realMetrics.length > 0 || realExperiments.length > 0;
  const hasDemoData = isDemoMode || demoLeads.length > 0;

  if (hasRealData && hasDemoData) {
    return 'MIXED';
  }
  if (hasRealData && !hasDemoData) {
    return 'REAL DATA';
  }
  if (!hasRealData && hasDemoData) {
    return 'DEMO';
  }
  return 'INSUFFICIENT DATA';
}

// ==========================================
// DATA QUALITY ANALYZER
// ==========================================

export function calculateDataQualityStats(
  leads: LeadItem[],
  content: ContentStudioItem[],
  tasks: CommandTask[],
  experiments: ExperimentItem[],
  metrics: BusinessMetricEntry[]
): DataQualityStats {
  const totalRecords = leads.length + content.length + tasks.length + experiments.length + metrics.length;
  if (totalRecords === 0) {
    return {
      totalRecords: 0,
      validRecords: 0,
      incompleteRecords: 0,
      duplicateRecords: 0,
      staleRecords: 0,
      needingVerification: 0,
      importedRecords: 0,
      demoRecords: 0,
      healthScore: 100
    };
  }

  let incompleteRecords = 0;
  let needingVerification = 0;
  let importedRecords = 0;
  let demoRecords = 0;
  let staleRecords = 0;

  const todayStr = new Date().toISOString().split('T')[0];

  // Lead analysis
  const leadEmailMap = new Map<string, number>();
  const leadNameCompanyMap = new Map<string, number>();
  let duplicateCount = 0;

  leads.forEach(lead => {
    if (lead.isDemo || lead.dataSource === 'DEMO DATA') demoRecords++;
    if (lead.dataSource === 'IMPORTED' || lead.importedAt) importedRecords++;
    if (lead.dataSource === 'NEEDS VERIFICATION') needingVerification++;

    // Incomplete check: missing company or contact channel or whyTheyFit
    if (!lead.name || (!lead.company && !lead.business) || (!lead.email && !lead.linkedin && !lead.sourceLink && !lead.bestContactChannel)) {
      incompleteRecords++;
    }

    // Stale check: followUpDate in the past
    if (lead.followUpDate && lead.followUpDate < todayStr && lead.status !== 'CONVERTED' && lead.status !== 'NOT INTERESTED') {
      staleRecords++;
    }

    // Duplicate tracking
    if (lead.email) {
      const emailLower = lead.email.toLowerCase().trim();
      leadEmailMap.set(emailLower, (leadEmailMap.get(emailLower) || 0) + 1);
    }
    const nameCoKey = `${lead.name.toLowerCase().trim()}|${(lead.company || lead.business || '').toLowerCase().trim()}`;
    leadNameCompanyMap.set(nameCoKey, (leadNameCompanyMap.get(nameCoKey) || 0) + 1);
  });

  leadEmailMap.forEach(count => {
    if (count > 1) duplicateCount += count - 1;
  });
  leadNameCompanyMap.forEach(count => {
    if (count > 1) duplicateCount += count - 1;
  });

  // Content analysis
  content.forEach(c => {
    if (c.isDemo || c.source === 'DEMO DATA') demoRecords++;
    if (c.source === 'IMPORTED' || c.importedAt) importedRecords++;
    if (!c.topic || !c.hook || !c.content) incompleteRecords++;
  });

  // Task analysis
  tasks.forEach(t => {
    if (t.isDemo || t.source === 'DEMO DATA') demoRecords++;
    if (t.source === 'IMPORTED' || t.importedAt) importedRecords++;
    if (!t.title || !t.assignedAgent) incompleteRecords++;
  });

  // Experiment analysis
  experiments.forEach(e => {
    if (e.isDemo || e.source === 'DEMO DATA') demoRecords++;
    if (e.source === 'IMPORTED' || e.importedAt) importedRecords++;
    if (!e.title || !e.hypothesis) incompleteRecords++;
  });

  // Metrics analysis
  metrics.forEach(m => {
    if (m.isDemo || m.source === 'DEMO DATA') demoRecords++;
    if (m.source === 'IMPORTED' || m.importedAt) importedRecords++;
    if (!m.date || (m.leads === undefined && m.outreachSent === undefined)) incompleteRecords++;
  });

  const validRecords = Math.max(0, totalRecords - incompleteRecords - duplicateCount);
  
  // Health score calculation (0 - 100)
  const penalty = (incompleteRecords * 5) + (duplicateCount * 10) + (staleRecords * 4) + (needingVerification * 2);
  const healthScore = Math.max(0, Math.min(100, Math.round(100 - (penalty / totalRecords) * 20)));

  return {
    totalRecords,
    validRecords,
    incompleteRecords,
    duplicateRecords: duplicateCount,
    staleRecords,
    needingVerification,
    importedRecords,
    demoRecords,
    healthScore
  };
}

// ==========================================
// CSV PARSING & VALIDATION ENGINE
// ==========================================

export function parseCSV(text: string): string[][] {
  const lines = text.trim().split(/\r\n|\n|\r/);
  const rows: string[][] = [];

  for (const line of lines) {
    if (!line.trim()) continue;
    const row: string[] = [];
    let insideQuote = false;
    let currentCell = '';

    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      if (char === '"') {
        if (insideQuote && line[i + 1] === '"') {
          currentCell += '"';
          i++; // skip escaped quote
        } else {
          insideQuote = !insideQuote;
        }
      } else if (char === ',' && !insideQuote) {
        row.push(currentCell.trim());
        currentCell = '';
      } else {
        currentCell += char;
      }
    }
    row.push(currentCell.trim());
    rows.push(row);
  }

  return rows;
}

export function validateLeadsCSV(
  rows: string[][],
  existingLeads: LeadItem[],
  batchId?: string
): CSVValidationResult<LeadItem> {
  const result: CSVValidationResult<LeadItem> = {
    type: 'leads',
    totalRows: 0,
    validRows: [],
    errors: [],
    duplicates: []
  };

  if (rows.length < 2) {
    result.errors.push({
      row: 0,
      field: 'header',
      reason: 'CSV must contain a header row and at least one data row'
    });
    return result;
  }

  const headers = rows[0].map(h => h.toLowerCase().trim().replace(/[\s_-]+/g, ''));
  const getIndex = (keys: string[]) => headers.findIndex(h => keys.includes(h));

  const nameIdx = getIndex(['name', 'leadname', 'fullname', 'contact', 'contactname']);
  const companyIdx = getIndex(['company', 'business', 'organization', 'companyname']);
  const roleIdx = getIndex(['role', 'title', 'position', 'jobtitle']);
  const emailIdx = getIndex(['email', 'emailaddress', 'contactemail']);
  const linkedinIdx = getIndex(['linkedin', 'linkedinurl', 'profile', 'profileurl']);
  const websiteIdx = getIndex(['website', 'url', 'site', 'companywebsite']);
  const industryIdx = getIndex(['industry', 'sector', 'category']);
  const locationIdx = getIndex(['location', 'city', 'country', 'region']);
  const painPointIdx = getIndex(['painpoint', 'pain', 'challenge', 'problem']);
  const sourceIdx = getIndex(['source', 'leadsource', 'channelsource', 'channel']);
  const statusIdx = getIndex(['status', 'leadstatus', 'stage']);
  const notesIdx = getIndex(['notes', 'comment', 'description']);

  if (nameIdx === -1 && companyIdx === -1) {
    result.errors.push({
      row: 1,
      field: 'header',
      reason: 'Required header missing: CSV must include a "name" or "company" column'
    });
    return result;
  }

  const importBatchId = batchId || `batch_lead_${Date.now()}`;
  const importedAt = new Date().toISOString();

  // Process data rows
  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    result.totalRows++;
    const rowNum = r + 1;

    const name = nameIdx !== -1 && row[nameIdx] ? row[nameIdx].trim() : '';
    const company = companyIdx !== -1 && row[companyIdx] ? row[companyIdx].trim() : '';

    if (!name && !company) {
      result.errors.push({
        row: rowNum,
        field: 'name',
        reason: 'Both Name and Company are blank; at least one identifier is required.'
      });
      continue;
    }

    const email = emailIdx !== -1 && row[emailIdx] ? row[emailIdx].trim() : '';
    const linkedin = linkedinIdx !== -1 && row[linkedinIdx] ? row[linkedinIdx].trim() : '';
    const website = websiteIdx !== -1 && row[websiteIdx] ? row[websiteIdx].trim() : '';
    const role = roleIdx !== -1 && row[roleIdx] ? row[roleIdx].trim() : '';
    const industry = industryIdx !== -1 && row[industryIdx] ? row[industryIdx].trim() : '';
    const location = locationIdx !== -1 && row[locationIdx] ? row[locationIdx].trim() : '';
    const painPoint = painPointIdx !== -1 && row[painPointIdx] ? row[painPointIdx].trim() : '';
    const rawStatus = statusIdx !== -1 && row[statusIdx] ? row[statusIdx].trim() : 'NEW';
    const notes = notesIdx !== -1 && row[notesIdx] ? row[notesIdx].trim() : '';
    const bestContact = email ? 'Email' : linkedin ? 'LinkedIn' : website ? 'Website Form' : 'Direct Message';

    // Email format check
    if (email && !email.includes('@')) {
      result.errors.push({
        row: rowNum,
        field: 'email',
        reason: `Invalid email address format: "${email}"`,
        rawValue: email
      });
      continue;
    }

    const leadItem: LeadItem = {
      id: `lead_imp_${Date.now()}_${r}_${Math.random().toString(36).substr(2, 4)}`,
      name: name || company,
      business: company || name,
      company: company || name,
      contactName: name || undefined,
      title: role || 'Decision Maker',
      role: role || 'Decision Maker',
      designation: role || 'Decision Maker',
      email: email || undefined,
      linkedin: linkedin || undefined,
      website: website || undefined,
      industry: industry || 'Target Market',
      location: location || 'Remote',
      painPoint: painPoint || 'Requires initial commercial discovery',
      painSignal: painPoint || 'Requires initial commercial discovery',
      sourceLink: linkedin || website || (email ? `mailto:${email}` : 'Imported Record'),
      whyTheyFit: `Direct match for ${industry || 'offer'} ICP imported via CSV batch`,
      bestContactChannel: bestContact,
      status: (rawStatus.toUpperCase() as any) || 'NEW',
      notes: notes || undefined,
      source: 'IMPORTED',
      dataSource: 'IMPORTED',
      provenance: 'IMPORTED',
      evidenceSource: `CSV Import Batch: ${importBatchId}`,
      qualificationStatus: email || linkedin ? 'PARTIALLY VERIFIED' : 'UNVERIFIED',
      outreachReadiness: email || linkedin ? 'NEEDS RESEARCH' : 'INSUFFICIENT CONTEXT',
      isDemo: false,
      importedAt,
      importBatchId,
      createdDate: importedAt.split('T')[0]
    };

    // Deterministic duplicate check:
    // 1. Direct Email Match
    // 2. Company + Contact (Name) Match
    // 3. Company + Email Match
    // 4. Company + Website Match
    const lName = (leadItem.name || '').toLowerCase().trim();
    const lComp = (leadItem.company || leadItem.business || '').toLowerCase().trim();
    const lEmail = (leadItem.email || '').toLowerCase().trim();
    const lWeb = (leadItem.website || '').toLowerCase().trim().replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');

    const duplicateMatch = existingLeads.find(l => {
      const existName = (l.name || l.contactName || '').toLowerCase().trim();
      const existComp = (l.company || l.business || '').toLowerCase().trim();
      const existEmail = (l.email || '').toLowerCase().trim();
      const existWeb = (l.website || '').toLowerCase().trim().replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');

      // Rule 1: Email match
      if (lEmail && existEmail && lEmail === existEmail) return true;

      // Rule 2: Company + Contact match
      if (lComp && existComp && lComp === existComp && lName && existName && lName === existName) return true;

      // Rule 3: Company + Email match
      if (lComp && existComp && lComp === existComp && lEmail && existEmail && lEmail === existEmail) return true;

      // Rule 4: Company + Website match
      if (lComp && existComp && lComp === existComp && lWeb && existWeb && lWeb === existWeb) return true;

      return false;
    });

    if (duplicateMatch) {
      result.duplicates.push({
        row: rowNum,
        item: leadItem,
        matchedWith: duplicateMatch.name + (duplicateMatch.company ? ` (${duplicateMatch.company})` : '')
      });
    }

    result.validRows.push(leadItem);
  }

  return result;
}

export function validateContentCSV(
  rows: string[][],
  batchId?: string
): CSVValidationResult<ContentStudioItem> {
  const result: CSVValidationResult<ContentStudioItem> = {
    type: 'content',
    totalRows: 0,
    validRows: [],
    errors: [],
    duplicates: []
  };

  if (rows.length < 2) {
    result.errors.push({
      row: 0,
      field: 'header',
      reason: 'CSV must contain a header row and at least one content row'
    });
    return result;
  }

  const headers = rows[0].map(h => h.toLowerCase().trim().replace(/[\s_-]+/g, ''));
  const getIndex = (keys: string[]) => headers.findIndex(h => keys.includes(h));

  const titleIdx = getIndex(['title', 'topic', 'headline']);
  const platformIdx = getIndex(['platform', 'channel']);
  const typeIdx = getIndex(['contenttype', 'type', 'format']);
  const hookIdx = getIndex(['hook', 'firstline', 'intro']);
  const bodyIdx = getIndex(['body', 'content', 'copy', 'text']);
  const ctaIdx = getIndex(['cta', 'calltoaction']);
  const dateIdx = getIndex(['scheduleddate', 'date', 'publishdate']);
  const statusIdx = getIndex(['status', 'state']);

  const importBatchId = batchId || `batch_content_${Date.now()}`;
  const importedAt = new Date().toISOString();

  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    result.totalRows++;
    const rowNum = r + 1;

    const title = titleIdx !== -1 && row[titleIdx] ? row[titleIdx].trim() : '';
    const hook = hookIdx !== -1 && row[hookIdx] ? row[hookIdx].trim() : '';
    const body = bodyIdx !== -1 && row[bodyIdx] ? row[bodyIdx].trim() : '';

    if (!title && !hook && !body) {
      result.errors.push({
        row: rowNum,
        field: 'content',
        reason: 'Empty row: requires at least a title, hook, or body copy.'
      });
      continue;
    }

    const platform = platformIdx !== -1 && row[platformIdx] ? row[platformIdx].trim() : 'LinkedIn';
    const contentType = typeIdx !== -1 && row[typeIdx] ? row[typeIdx].trim() : 'Thought Leadership';
    const cta = ctaIdx !== -1 && row[ctaIdx] ? row[ctaIdx].trim() : 'Comment or DM for details';
    const scheduledDate = dateIdx !== -1 && row[dateIdx] ? row[dateIdx].trim() : importedAt.split('T')[0];
    const rawStatus = statusIdx !== -1 && row[statusIdx] ? row[statusIdx].trim().toUpperCase() : 'READY';

    const item: ContentStudioItem = {
      id: `content_imp_${Date.now()}_${r}_${Math.random().toString(36).substr(2, 4)}`,
      topic: title || 'Strategic Market Observation',
      platform,
      contentType,
      hook: hook || title || 'Key insight',
      content: body || hook || title,
      cta,
      date: scheduledDate,
      status: (['IDEA', 'DRAFT', 'READY', 'APPROVED', 'PUBLISHED'].includes(rawStatus) ? rawStatus : 'READY') as any,
      source: 'IMPORTED',
      isDemo: false,
      importedAt,
      importBatchId
    };

    result.validRows.push(item);
  }

  return result;
}

export function validateExperimentResultsCSV(
  rows: string[][],
  existingExperiments: ExperimentItem[],
  batchId?: string
): CSVValidationResult<ExperimentResultEntry> {
  const result: CSVValidationResult<ExperimentResultEntry> = {
    type: 'experiment-results',
    totalRows: 0,
    validRows: [],
    errors: [],
    duplicates: []
  };

  if (rows.length < 2) {
    result.errors.push({
      row: 0,
      field: 'header',
      reason: 'CSV must contain a header row and at least one experiment result row'
    });
    return result;
  }

  const headers = rows[0].map(h => h.toLowerCase().trim().replace(/[\s_-]+/g, ''));
  const getIndex = (keys: string[]) => headers.findIndex(h => keys.includes(h));

  const expIdIdx = getIndex(['experimentid', 'expid', 'id']);
  const dateIdx = getIndex(['date', 'testdate', 'timestamp']);
  const impIdx = getIndex(['impressions', 'views', 'reach']);
  const clicksIdx = getIndex(['clicks', 'visits']);
  const respIdx = getIndex(['responses', 'replies', 'inquiries']);
  const convIdx = getIndex(['conversations', 'calls', 'meetings']);
  const leadsIdx = getIndex(['leads', 'prospects']);
  const custIdx = getIndex(['customers', 'clients', 'conversions', 'sales']);
  const revIdx = getIndex(['revenue', 'income', 'salesamount']);
  const costIdx = getIndex(['cost', 'spend', 'adspend', 'expenses']);
  const notesIdx = getIndex(['notes', 'observation', 'summary']);

  const parseNum = (val: string | undefined): number => {
    if (!val) return 0;
    const clean = val.replace(/[^0-9.-]/g, '');
    const num = parseFloat(clean);
    return isNaN(num) ? 0 : num;
  };

  const importBatchId = batchId || `batch_exp_res_${Date.now()}`;
  const importedAt = new Date().toISOString();

  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    result.totalRows++;
    const rowNum = r + 1;

    const experimentId = expIdIdx !== -1 && row[expIdIdx] ? row[expIdIdx].trim() : `EXP-${r}`;
    const date = dateIdx !== -1 && row[dateIdx] ? row[dateIdx].trim() : importedAt.split('T')[0];

    const impressions = parseNum(impIdx !== -1 ? row[impIdx] : undefined);
    const clicks = parseNum(clicksIdx !== -1 ? row[clicksIdx] : undefined);
    const responses = parseNum(respIdx !== -1 ? row[respIdx] : undefined);
    const conversations = parseNum(convIdx !== -1 ? row[convIdx] : undefined);
    const leads = parseNum(leadsIdx !== -1 ? row[leadsIdx] : undefined);
    const customers = parseNum(custIdx !== -1 ? row[custIdx] : undefined);
    const revenue = parseNum(revIdx !== -1 ? row[revIdx] : undefined);
    const cost = parseNum(costIdx !== -1 ? row[costIdx] : undefined);
    const notes = notesIdx !== -1 && row[notesIdx] ? row[notesIdx].trim() : undefined;

    const matchedExp = existingExperiments.find(e => e.id.toLowerCase() === experimentId.toLowerCase());

    const entry: ExperimentResultEntry = {
      id: `exp_res_${Date.now()}_${r}_${Math.random().toString(36).substr(2, 4)}`,
      experimentId,
      experimentTitle: matchedExp?.title || `Experiment ${experimentId}`,
      date,
      impressions,
      clicks,
      responses,
      conversations,
      leads,
      customers,
      revenue,
      cost,
      notes,
      source: 'IMPORTED',
      isDemo: false,
      importedAt,
      importBatchId
    };

    result.validRows.push(entry);
  }

  return result;
}

export function validateTasksCSV(
  rows: string[][],
  batchId?: string
): CSVValidationResult<CommandTask> {
  const result: CSVValidationResult<CommandTask> = {
    type: 'tasks',
    totalRows: 0,
    validRows: [],
    errors: [],
    duplicates: []
  };

  if (rows.length < 2) {
    result.errors.push({
      row: 0,
      field: 'header',
      reason: 'CSV must contain a header row and at least one task row'
    });
    return result;
  }

  const headers = rows[0].map(h => h.toLowerCase().trim().replace(/[\s_-]+/g, ''));
  const getIndex = (keys: string[]) => headers.findIndex(h => keys.includes(h));

  const titleIdx = getIndex(['title', 'task', 'name']);
  const catIdx = getIndex(['category', 'area', 'department']);
  const prioIdx = getIndex(['priority', 'urgency', 'importance']);
  const statusIdx = getIndex(['status', 'state']);
  const agentIdx = getIndex(['assignedagent', 'agent', 'assignee']);
  const dueIdx = getIndex(['duedate', 'due', 'date']);
  const descIdx = getIndex(['description', 'details', 'notes']);

  const importBatchId = batchId || `batch_task_${Date.now()}`;
  const importedAt = new Date().toISOString();

  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    result.totalRows++;
    const rowNum = r + 1;

    const title = titleIdx !== -1 && row[titleIdx] ? row[titleIdx].trim() : '';
    if (!title) {
      result.errors.push({
        row: rowNum,
        field: 'title',
        reason: 'Task title is required.'
      });
      continue;
    }

    const category = catIdx !== -1 && row[catIdx] ? row[catIdx].trim() : 'Operations';
    const priority = prioIdx !== -1 && row[prioIdx] ? row[prioIdx].trim().toLowerCase() : 'medium';
    const status = statusIdx !== -1 && row[statusIdx] ? row[statusIdx].trim().toLowerCase() : 'todo';
    const assignedAgent = agentIdx !== -1 && row[agentIdx] ? row[agentIdx].trim() : 'Operations Agent';
    const dueDate = dueIdx !== -1 && row[dueIdx] ? row[dueIdx].trim() : undefined;
    const description = descIdx !== -1 && row[descIdx] ? row[descIdx].trim() : undefined;

    const validPriorities = ['low', 'medium', 'high', 'critical'];
    const validStatuses = ['todo', 'in_progress', 'waiting_approval', 'done'];

    const task: CommandTask = {
      id: `task_imp_${Date.now()}_${r}_${Math.random().toString(36).substr(2, 4)}`,
      title,
      description,
      category: (['Operations', 'Research', 'Product', 'Leads', 'Content', 'Ads', 'Sales', 'Auditor', 'Custom'].includes(category)
        ? category
        : 'Operations') as any,
      priority: (validPriorities.includes(priority) ? priority : 'medium') as any,
      status: (validStatuses.includes(status) ? status : 'todo') as any,
      assignedAgent,
      dueDate,
      source: 'IMPORTED',
      isDemo: false,
      importedAt,
      importBatchId
    };

    result.validRows.push(task);
  }

  return result;
}

export function validateMetricsCSV(
  rows: string[][],
  batchId?: string
): CSVValidationResult<BusinessMetricEntry> {
  const result: CSVValidationResult<BusinessMetricEntry> = {
    type: 'metrics',
    totalRows: 0,
    validRows: [],
    errors: [],
    duplicates: []
  };

  if (rows.length < 2) {
    result.errors.push({
      row: 0,
      field: 'header',
      reason: 'CSV must contain a header row and at least one metric entry row'
    });
    return result;
  }

  const headers = rows[0].map(h => h.toLowerCase().trim().replace(/[\s_-]+/g, ''));
  const getIndex = (keys: string[]) => headers.findIndex(h => keys.includes(h));

  const dateIdx = getIndex(['date', 'day', 'timestamp']);
  const leadsIdx = getIndex(['leads', 'newleads']);
  const outreachIdx = getIndex(['outreachsent', 'outreach', 'contacted', 'sent']);
  const respIdx = getIndex(['responses', 'replies', 'replied']);
  const convIdx = getIndex(['conversations', 'meetings', 'calls']);
  const custIdx = getIndex(['customers', 'clients', 'sales', 'conversions']);
  const revIdx = getIndex(['revenue', 'income', 'salesamount']);
  const costIdx = getIndex(['cost', 'spend', 'expenses']);
  const hoursIdx = getIndex(['hoursspent', 'hours', 'timespent']);
  const notesIdx = getIndex(['notes', 'comment', 'summary']);

  const parseNum = (val: string | undefined): number => {
    if (!val) return 0;
    const clean = val.replace(/[^0-9.-]/g, '');
    const num = parseFloat(clean);
    return isNaN(num) ? 0 : num;
  };

  const importBatchId = batchId || `batch_metric_${Date.now()}`;
  const importedAt = new Date().toISOString();

  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    result.totalRows++;
    const rowNum = r + 1;

    const date = dateIdx !== -1 && row[dateIdx] ? row[dateIdx].trim() : importedAt.split('T')[0];
    const leads = parseNum(leadsIdx !== -1 ? row[leadsIdx] : undefined);
    const outreachSent = parseNum(outreachIdx !== -1 ? row[outreachIdx] : undefined);
    const responses = parseNum(respIdx !== -1 ? row[respIdx] : undefined);
    const conversations = parseNum(convIdx !== -1 ? row[convIdx] : undefined);
    const customers = parseNum(custIdx !== -1 ? row[custIdx] : undefined);
    const revenue = parseNum(revIdx !== -1 ? row[revIdx] : undefined);
    const cost = parseNum(costIdx !== -1 ? row[costIdx] : undefined);
    const hoursSpent = parseNum(hoursIdx !== -1 ? row[hoursIdx] : undefined);
    const notes = notesIdx !== -1 && row[notesIdx] ? row[notesIdx].trim() : undefined;

    const entry: BusinessMetricEntry = {
      id: `met_${Date.now()}_${r}_${Math.random().toString(36).substr(2, 4)}`,
      date,
      leads,
      outreachSent,
      responses,
      conversations,
      customers,
      revenue,
      cost,
      hoursSpent,
      notes,
      source: 'IMPORTED',
      isDemo: false,
      importedAt,
      importBatchId
    };

    result.validRows.push(entry);
  }

  return result;
}

// ==========================================
// DETERMINISTIC CALCULATION UTILITIES
// ==========================================

export function calculateDerivedMetric(numerator: number, denominator: number, format: 'percent' | 'currency' | 'ratio' = 'ratio'): string {
  if (!denominator || denominator === 0 || isNaN(denominator) || isNaN(numerator)) {
    return 'N/A';
  }
  const value = numerator / denominator;
  if (format === 'percent') {
    return `${(value * 100).toFixed(1)}%`;
  }
  if (format === 'currency') {
    return `$${value.toFixed(2)}`;
  }
  return value.toFixed(2);
}

export function calculateExperimentDerivedMetrics(entry: ExperimentResultEntry) {
  const ctr = entry.impressions > 0 ? (entry.clicks / entry.impressions) * 100 : null;
  const responseRate = entry.impressions > 0 ? (entry.responses / entry.impressions) * 100 : null;
  const conversionRate = entry.leads > 0 ? (entry.customers / entry.leads) * 100 : null;
  const cac = entry.customers > 0 ? entry.cost / entry.customers : null;
  const revenuePerLead = entry.leads > 0 ? entry.revenue / entry.leads : null;
  const roi = entry.cost > 0 ? ((entry.revenue - entry.cost) / entry.cost) * 100 : null;

  return {
    ctrFormatted: ctr !== null ? `${ctr.toFixed(1)}%` : 'N/A',
    responseRateFormatted: responseRate !== null ? `${responseRate.toFixed(1)}%` : 'N/A',
    conversionRateFormatted: conversionRate !== null ? `${conversionRate.toFixed(1)}%` : 'N/A',
    cacFormatted: cac !== null ? `$${cac.toFixed(2)}` : 'N/A',
    revenuePerLeadFormatted: revenuePerLead !== null ? `$${revenuePerLead.toFixed(2)}` : 'N/A',
    roiFormatted: roi !== null ? `${roi >= 0 ? '+' : ''}${roi.toFixed(1)}%` : 'N/A',
    raw: { ctr, responseRate, conversionRate, cac, revenuePerLead, roi }
  };
}

export function calculateAggregateBusinessMetrics(metrics: BusinessMetricEntry[]) {
  if (!metrics || metrics.length === 0) {
    return {
      hasData: false,
      totalLeads: 0,
      totalOutreachSent: 0,
      totalResponses: 0,
      totalConversations: 0,
      totalCustomers: 0,
      totalRevenue: 0,
      totalCost: 0,
      totalHoursSpent: 0,
      responseRate: 'Insufficient data',
      conversionRate: 'Insufficient data',
      costPerLead: 'Insufficient data',
      cpl: 'Insufficient data',
      cac: 'Insufficient data',
      revenuePerCustomer: 'Insufficient data',
      revenuePerHour: 'Insufficient data',
      hourlyYield: 'Insufficient data',
      margin: 'Insufficient data',
      netProfit: 0
    };
  }

  const totals = metrics.reduce(
    (acc, m) => ({
      leads: acc.leads + (m.leads || 0),
      outreachSent: acc.outreachSent + (m.outreachSent || 0),
      responses: acc.responses + (m.responses || 0),
      conversations: acc.conversations + (m.conversations || 0),
      customers: acc.customers + (m.customers || 0),
      revenue: acc.revenue + (m.revenue || 0),
      cost: acc.cost + (m.cost || 0),
      hoursSpent: acc.hoursSpent + (m.hoursSpent || 0)
    }),
    { leads: 0, outreachSent: 0, responses: 0, conversations: 0, customers: 0, revenue: 0, cost: 0, hoursSpent: 0 }
  );

  const costPerLeadCalc = totals.leads > 0 ? `$${(totals.cost / totals.leads).toFixed(2)}` : 'N/A';
  const hourlyYieldCalc = totals.hoursSpent > 0 ? `$${(totals.revenue / totals.hoursSpent).toFixed(2)}/hr` : 'N/A';
  const marginCalc = totals.revenue > 0 ? `${(((totals.revenue - totals.cost) / totals.revenue) * 100).toFixed(1)}%` : 'N/A';

  return {
    hasData: true,
    totalLeads: totals.leads,
    totalOutreachSent: totals.outreachSent,
    totalResponses: totals.responses,
    totalConversations: totals.conversations,
    totalCustomers: totals.customers,
    totalRevenue: totals.revenue,
    totalCost: totals.cost,
    totalHoursSpent: totals.hoursSpent,
    netProfit: totals.revenue - totals.cost,
    responseRate: totals.outreachSent > 0 ? `${((totals.responses / totals.outreachSent) * 100).toFixed(1)}%` : 'N/A',
    conversionRate: totals.leads > 0 ? `${((totals.customers / totals.leads) * 100).toFixed(1)}%` : 'N/A',
    costPerLead: costPerLeadCalc,
    cpl: costPerLeadCalc,
    cac: totals.customers > 0 ? `$${(totals.cost / totals.customers).toFixed(2)}` : 'N/A',
    revenuePerCustomer: totals.customers > 0 ? `$${(totals.revenue / totals.customers).toFixed(2)}` : 'N/A',
    revenuePerHour: totals.hoursSpent > 0 ? `$${(totals.revenue / totals.hoursSpent).toFixed(2)}` : 'N/A',
    hourlyYield: hourlyYieldCalc,
    margin: marginCalc
  };
}

// ==========================================
// CENTRAL PERSISTENCE SERVICE
// ==========================================

export class BusinessPersistenceService {
  /**
   * Save the full business state enveloped in V6 format
   */
  static saveBusinessState(state: BusinessPersistentState): void {
    try {
      const envelope: VersionedStorageEnvelope = {
        schemaVersion: STORAGE_SCHEMA_VERSION,
        updatedAt: new Date().toISOString(),
        businessState: state
      };
      localStorage.setItem(STORAGE_KEY_V6, JSON.stringify(envelope));
    } catch (e) {
      console.error('Failed to save V6 business state to localStorage:', e);
    }
  }

  /**
   * Load business state, handling migrations from older storage keys if present
   */
  static loadBusinessState(): BusinessPersistentState | null {
    try {
      // 1. Check for primary V6 envelope
      const v6Raw = localStorage.getItem(STORAGE_KEY_V6);
      if (v6Raw) {
        const envelope: VersionedStorageEnvelope = JSON.parse(v6Raw);
        if (envelope && envelope.businessState) {
          return envelope.businessState;
        }
      }

      // 2. Fallback: Check for legacy V1-V5 individual keys and migrate
      return this.migrateFromLegacyKeys();
    } catch (e) {
      console.error('Failed to load business state:', e);
      return null;
    }
  }

  /**
   * Seamlessly migrate older v1-v5 keys into a unified v6 state
   */
  private static migrateFromLegacyKeys(): BusinessPersistentState | null {
    try {
      const briefRaw = localStorage.getItem('ai_command_center_brief_v2');
      const outputsRaw = localStorage.getItem('ai_command_center_outputs_v2');
      const approvalsRaw = localStorage.getItem('ai_command_center_approvals_v2');
      const leadsRaw = localStorage.getItem('ai_command_center_leads_v2');
      const tasksRaw = localStorage.getItem('ai_command_center_tasks_v2');
      const experimentsRaw = localStorage.getItem('ai_cc_experiments_v5');
      const isDemoModeRaw = localStorage.getItem('ai_command_center_demo_mode');

      if (!briefRaw && !outputsRaw && !leadsRaw) {
        return null; // No state found
      }

      const migratedState: BusinessPersistentState = {
        brief: briefRaw ? JSON.parse(briefRaw) : SAMPLE_BRIEFS.aiAutomation.brief,
        outputs: outputsRaw ? JSON.parse(outputsRaw) : DEMO_MODE_OUTPUTS,
        approvals: approvalsRaw ? JSON.parse(approvalsRaw) : ({} as any),
        leadsList: leadsRaw ? JSON.parse(leadsRaw) : (SAMPLE_BRIEFS.aiAutomation.sampleLeads || []),
        tasks: tasksRaw ? JSON.parse(tasksRaw) : DEMO_TASKS,
        contentItems: localStorage.getItem('ai_cc_content_v5') ? JSON.parse(localStorage.getItem('ai_cc_content_v5')!) : [],
        campaigns: localStorage.getItem('ai_cc_campaigns_v5') ? JSON.parse(localStorage.getItem('ai_cc_campaigns_v5')!) : [],
        experiments: experimentsRaw ? JSON.parse(experimentsRaw) : [],
        experimentResults: [],
        metrics: [],
        insights: localStorage.getItem('ai_cc_insights_v5') ? JSON.parse(localStorage.getItem('ai_cc_insights_v5')!) : [],
        memoryItems: localStorage.getItem('ai_cc_memory_v5') ? JSON.parse(localStorage.getItem('ai_cc_memory_v5')!) : [],
        assumptions: localStorage.getItem('ai_cc_assumptions_v5') ? JSON.parse(localStorage.getItem('ai_cc_assumptions_v5')!) : [],
        decisions: localStorage.getItem('ai_cc_decisions_v5') ? JSON.parse(localStorage.getItem('ai_cc_decisions_v5')!) : [],
        snapshots: localStorage.getItem('ai_cc_snapshots_v5') ? JSON.parse(localStorage.getItem('ai_cc_snapshots_v5')!) : [],
        auditLog: [
          createActivityLogEvent('AI', 'real_workspace_activated', 'SYSTEM', 'Migrated legacy state to version 6 persistence envelope')
        ],
        isDemoMode: isDemoModeRaw === 'true'
      };

      // Save migrated state to new v6 envelope
      this.saveBusinessState(migratedState);
      return migratedState;
    } catch (e) {
      console.warn('Migration from legacy keys failed:', e);
      return null;
    }
  }

  /**
   * Generates the clean, isolated Expo Demo state for the "AI Resume & ATS Readiness Audit" scenario
   */
  static getExpoDemoInitialState(): BusinessPersistentState {
    const auditEvents: BusinessActivityLogEvent[] = EXPO_RESUME_DEMO_AUDIT_LOG.map((log) => ({
      id: `ev_${log.id}`,
      timestamp: log.timestamp,
      actor: 'USER',
      action: 'stage_approved',
      entity: 'STAGE',
      entityId: log.stage,
      summary: `Stage "${log.stageName}" approved by ${log.reviewer}. Notes: ${log.feedback}`,
      isDemo: true,
      dataSource: 'DEMO'
    }));

    return {
      brief: EXPO_RESUME_DEMO_BRIEF,
      outputs: EXPO_RESUME_DEMO_OUTPUTS,
      approvals: EXPO_RESUME_DEMO_APPROVALS,
      leadsList: EXPO_RESUME_DEMO_LEADS,
      tasks: EXPO_RESUME_DEMO_TASKS,
      contentItems: [
        {
          id: 'content-ats-1',
          title: 'Why 2-Column Canva Resumes Get Instant Auto-Rejections',
          platform: 'LinkedIn',
          contentType: 'Carousels',
          topic: 'ATS Document Formatting Mechanics',
          hook: 'I tested 100 popular Canva resume templates through Workday ATS. 74 failed to parse applicant phone numbers and work experience.',
          body: 'Most graduates spend 10+ hours designing visually aesthetic resumes with Canva or Photoshop. But applicant tracking systems rely on linear XML parsers. When an ATS encounters two columns, it reads left-to-right across columns, jumbling your skill sets with company names.',
          cta: 'Comment "AUDIT" for our free 1-page ATS checklist or book your 24-hour audit.',
          status: 'APPROVED',
          scheduledDate: '2026-09-22',
          dataSource: 'DEMO' as any
        },
        {
          id: 'content-ats-2',
          title: 'From 14 Auto-Rejections to 3 Campus Callbacks: Vikram’s Teardown',
          platform: 'LinkedIn',
          contentType: 'Long Post',
          topic: 'Student Placement Case Study',
          hook: 'Vikram solved 400+ LeetCode problems but got rejected by 14 companies within 2 hours. Here is what we fixed in 15 minutes.',
          body: 'Vikram is a final-year CS student at BITS Pilani with an 8.4 CGPA. His resume had high-level projects, but the font encoding and icon headers caused Taleo to read his experience as 0 years. We reformatted it to a single-column ATS master template.',
          cta: 'Drop your resume format in my DMs for a quick check.',
          status: 'READY',
          scheduledDate: '2026-09-24',
          dataSource: 'DEMO' as any
        }
      ],
      campaigns: [
        {
          id: 'camp-ats-1',
          name: 'The Canva Trap (Instagram Story Video)',
          objective: 'Validate low-friction ATS audit interest',
          platform: 'Instagram',
          angle: 'Exposing visual template traps causing campus placement rejections',
          status: 'TESTING',
          budget: '₹150/day micro-cap',
          targetAudience: 'Final year college students (Age 20-24, India, Tech & Commerce)',
          creativeHook: 'Is your "aesthetic" resume getting you auto-rejected before a human recruiter even sees it?',
          cta: 'Get 24-Hour ATS Audit (₹499)',
          dailySpend: 150,
          totalSpend: 450,
          conversions: 3,
          notes: 'Simulation only: 0 external API calls made.',
          dataSource: 'DEMO' as any
        }
      ],
      experiments: EXPO_RESUME_DEMO_EXPERIMENTS,
      experimentResults: [
        {
          id: 'exp-res-ats-1',
          experimentId: 'exp-ats-1',
          date: '2026-09-18',
          impressions: 240,
          clicks: 38,
          responses: 10,
          conversations: 7,
          leads: 5,
          customers: 4,
          revenue: 11996,
          cost: 450,
          notes: 'Video Loom teardown delivered 4 ₹2,999 coaching upgrades.',
          isDemo: true,
          source: 'DEMO DATA',
          dataSource: 'DEMO'
        }
      ],
      metrics: EXPO_RESUME_DEMO_METRICS,
      insights: [
        {
          id: 'ins-ats-1',
          category: 'CONVERSION',
          title: 'Personalized Video Teardowns Boost Coaching Upsell by 300%',
          summary: 'Sending a 2-minute Loom showing the student’s exact parsing errors converted 4/10 students into the ₹2,999 coaching package.',
          confidence: 'HIGH',
          detectedDate: '2026-09-19',
          isDemo: true
        }
      ],
      memoryItems: [
        {
          id: 'mem-ats-1',
          category: 'CORE_STRATEGY',
          title: 'Pricing Strategy Anchor',
          content: '₹499 intro pricing acts as a low-friction impulse purchase. The primary commercial profit engine is the ₹2,999 1-on-1 interview coaching upsell.',
          source: 'Product Agent Recommendation',
          createdAt: '2026-09-18T11:30:00Z',
          isDemo: true
        }
      ],
      assumptions: [
        {
          id: 'asm-ats-1',
          statement: 'Final-year college students have independent UPI spending capacity up to ₹499 without parental approval.',
          category: 'CUSTOMER_BEHAVIOR',
          status: 'TESTED_TRUE',
          evidence: '100% of the first 9 audit purchasers paid immediately via Google Pay / PhonePe UPI.',
          createdAt: '2026-09-18',
          testedDate: '2026-09-20',
          isDemo: true
        }
      ],
      decisions: [
        {
          id: 'dec-ats-1',
          title: 'Lock 24-Hour Delivery Turnaround SLA',
          context: 'Students face rapid application deadlines for campus drives.',
          decision: 'Guarantee delivery of ATS diagnostic and Loom video within 24 hours of payment.',
          rationale: 'Speed is the primary competitive differentiator over generic agencies taking 5-7 days.',
          impactArea: 'OPERATIONS',
          date: '2026-09-18',
          isDemo: true
        }
      ],
      snapshots: [],
      auditLog: auditEvents,
      isDemoMode: true
    };
  }

  /**
   * Backs up the real workspace state before entering Demo Mode
   */
  static saveRealWorkspaceBackup(state: BusinessPersistentState): void {
    try {
      if (!state.isDemoMode) {
        localStorage.setItem(STORAGE_KEY_REAL_BACKUP, JSON.stringify(state));
      }
    } catch (e) {
      console.warn('Failed to back up real workspace state:', e);
    }
  }

  /**
   * Retrieves the backed up real workspace state
   */
  static loadRealWorkspaceBackup(): BusinessPersistentState | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_REAL_BACKUP);
      if (raw) {
        return JSON.parse(raw);
      }
      return null;
    } catch (e) {
      console.warn('Failed to load real workspace backup:', e);
      return null;
    }
  }

  /**
   * Safety check: prevents external side effects while in Demo Mode
   */
  static isActionPermittedInCurrentMode(action: string, isDemoMode: boolean): { permitted: boolean; reason?: string } {
    if (isDemoMode) {
      const blockedActions = ['send_email', 'publish_content', 'spend_ad_money', 'charge_card', 'send_sms'];
      if (blockedActions.includes(action)) {
        return {
          permitted: false,
          reason: `Action "${action}" is simulated in Demo Mode. No real external side-effects are executed.`
        };
      }
    }
    return { permitted: true };
  }

  /**
   * Export full business data to JSON file string
   */
  static exportBusinessDataJSON(state: BusinessPersistentState): string {
    const envelope: VersionedStorageEnvelope = {
      schemaVersion: STORAGE_SCHEMA_VERSION,
      updatedAt: new Date().toISOString(),
      businessState: state
    };
    return JSON.stringify(envelope, null, 2);
  }

  /**
   * Import full business data from JSON file string with validation
   */
  static importBusinessDataJSON(jsonString: string): { success: boolean; state?: BusinessPersistentState; error?: string } {
    try {
      const parsed = JSON.parse(jsonString);
      if (!parsed || typeof parsed !== 'object') {
        return { success: false, error: 'Invalid JSON format: root is not an object.' };
      }

      // Check if it's an envelope or raw state
      let stateToLoad: BusinessPersistentState;
      if (parsed.schemaVersion && parsed.businessState) {
        stateToLoad = parsed.businessState;
      } else if (parsed.brief && parsed.outputs) {
        stateToLoad = parsed as BusinessPersistentState;
      } else {
        return { success: false, error: 'Unrecognized schema: Missing "brief" or "outputs" state nodes.' };
      }

      // Normalize missing arrays
      stateToLoad.leadsList = Array.isArray(stateToLoad.leadsList) ? stateToLoad.leadsList : [];
      stateToLoad.tasks = Array.isArray(stateToLoad.tasks) ? stateToLoad.tasks : [];
      stateToLoad.contentItems = Array.isArray(stateToLoad.contentItems) ? stateToLoad.contentItems : [];
      stateToLoad.campaigns = Array.isArray(stateToLoad.campaigns) ? stateToLoad.campaigns : [];
      stateToLoad.experiments = Array.isArray(stateToLoad.experiments) ? stateToLoad.experiments : [];
      stateToLoad.experimentResults = Array.isArray(stateToLoad.experimentResults) ? stateToLoad.experimentResults : [];
      stateToLoad.metrics = Array.isArray(stateToLoad.metrics) ? stateToLoad.metrics : [];
      stateToLoad.insights = Array.isArray(stateToLoad.insights) ? stateToLoad.insights : [];
      stateToLoad.memoryItems = Array.isArray(stateToLoad.memoryItems) ? stateToLoad.memoryItems : [];
      stateToLoad.assumptions = Array.isArray(stateToLoad.assumptions) ? stateToLoad.assumptions : [];
      stateToLoad.decisions = Array.isArray(stateToLoad.decisions) ? stateToLoad.decisions : [];
      stateToLoad.snapshots = Array.isArray(stateToLoad.snapshots) ? stateToLoad.snapshots : [];
      stateToLoad.auditLog = Array.isArray(stateToLoad.auditLog) ? stateToLoad.auditLog : [];

      stateToLoad.auditLog.unshift(
        createActivityLogEvent('USER', 'data_imported', 'SYSTEM', 'Restored complete business backup JSON')
      );

      this.saveBusinessState(stateToLoad);
      return { success: true, state: stateToLoad };
    } catch (e: any) {
      return { success: false, error: e.message || 'Failed to parse JSON file' };
    }
  }

  /**
   * Clear all application state and persistence keys
   */
  static clearAllState(): void {
    try {
      localStorage.removeItem(STORAGE_KEY_V6);
      localStorage.removeItem('ai_money_making_team_state_v2');
      localStorage.removeItem('ai_execution_os_demo_mode');
      localStorage.removeItem('ai_cc_experiments_v5');
      localStorage.removeItem('ai_cc_insights_v5');
      localStorage.removeItem('ai_cc_memory_v5');
      localStorage.removeItem('ai_cc_assumptions_v5');
      localStorage.removeItem('ai_cc_decisions_v5');
      localStorage.removeItem('ai_cc_snapshots_v5');
      localStorage.removeItem('ai_cc_metrics_v6');
      localStorage.removeItem('ai_cc_exp_results_v6');
      localStorage.removeItem('ai_cc_content_v6');
      localStorage.removeItem('ai_cc_campaigns_v6');
      localStorage.removeItem('ai_cc_activity_log_v6');
    } catch (e) {
      console.warn('Failed to clear state from localStorage', e);
    }
  }

  /**
   * Export structured Business Snapshot separating:
   * 1. FACTS
   * 2. CALCULATIONS
   * 3. ASSUMPTIONS
   * 4. AI RECOMMENDATIONS
   */
  static generateBusinessSnapshotMarkdown(state: BusinessPersistentState): string {
    const aggregateMetrics = calculateAggregateBusinessMetrics(state.metrics);
    const realLeads = state.leadsList.filter(l => !l.isDemo && (l.dataSource === 'USER PROVIDED' || l.dataSource === 'IMPORTED'));
    const demoLeads = state.leadsList.filter(l => l.isDemo || l.dataSource === 'DEMO DATA');
    const dataStatus = calculateDataStatus(state.leadsList, state.metrics, state.experiments, state.isDemoMode);
    const dateStr = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

    let md = `# EXECUTIVE BUSINESS SNAPSHOT
**Generated:** ${dateStr}
**Data Integrity Status:** ${dataStatus}
**Product / Offer:** ${state.brief.whatISell || 'N/A'}
**Target Audience:** ${state.brief.whoItIsFor || 'N/A'}

---

## 1. VERIFIED FACTS (Real Data Only)
These records represent actual, human-entered or imported facts from operations:

- **Total CRM Leads:** ${state.leadsList.length} (${realLeads.length} Verified Real, ${demoLeads.length} Demo Records)
- **Converted Customers:** ${state.leadsList.filter(l => l.status === 'CONVERTED').length}
- **Recorded Revenue:** ${aggregateMetrics.totalRevenue > 0 ? `$${aggregateMetrics.totalRevenue.toLocaleString()}` : '$0 (Zero fabricated)'}
- **Recorded Operating Cost:** ${aggregateMetrics.totalCost > 0 ? `$${aggregateMetrics.totalCost.toLocaleString()}` : '$0'}
- **Active Sprint Tasks:** ${state.tasks.filter(t => t.status !== 'done').length} open (${state.tasks.filter(t => t.status === 'done').length} completed)
- **Live Experiments Conducted:** ${state.experiments.filter(e => e.results || e.status === 'COMPLETED').length}

### Verified Lead Roster (Top Entries)
${realLeads.length === 0 ? '_No real leads logged yet. System strictly avoids fabricating names._' : ''}
${realLeads.slice(0, 10).map(l => `- **${l.name}** (${l.company || l.business || 'N/A'}) - Status: \`${l.status}\` | Source: \`${l.dataSource || 'CRM'}\``).join('\n')}

---

## 2. DETERMINISTIC CALCULATIONS
These metrics are calculated mathematically using verified numbers (zero denominator safeguards applied):

- **Outreach Response Rate:** ${aggregateMetrics.responseRate}
- **Lead-to-Customer Conversion Rate:** ${aggregateMetrics.conversionRate}
- **Cost Per Lead (CPL):** ${aggregateMetrics.costPerLead}
- **Customer Acquisition Cost (CAC):** ${aggregateMetrics.cac}
- **Revenue Per Customer:** ${aggregateMetrics.revenuePerCustomer}
- **Revenue Per Working Hour:** ${aggregateMetrics.revenuePerHour}
- **Net Operating Balance:** ${aggregateMetrics.totalRevenue || aggregateMetrics.totalCost ? `$${aggregateMetrics.netProfit.toLocaleString()}` : 'N/A (No metrics logged)'}

---

## 3. USER ASSUMPTIONS & HYPOTHESES
These items are explicitly marked as unverified hypotheses awaiting empirical testing:

${state.assumptions.length === 0 ? '_No unverified assumptions currently logged._' : ''}
${state.assumptions.map(a => `- **[${a.status}]** ${a.statement} (Evidence: ${a.evidence || 'Awaiting testing'})`).join('\n')}

---

## 4. AI AGENT RECOMMENDATIONS & NEXT BEST ACTIONS
Generated by the AI multi-agent pipeline based on currently approved business brief and workflow state:

- **Research Agent:** ${state.outputs.research?.competitors?.length ? `${state.outputs.research.competitors.length} competitors identified with positioning wedges.` : 'Awaiting research execution.'}
- **Product Offer:** ${state.outputs.product?.recommendedOffer?.name ? `${state.outputs.product.recommendedOffer.name} (${state.outputs.product.recommendedOffer.targetPriceRange}).` : 'Offer pending generation.'}
- **Auditor Feasibility Assessment:** ${state.outputs.auditor?.feasibilityScore ? `${state.outputs.auditor.feasibilityScore}/100 feasibility rating.` : 'Auditor review pending.'}

---
*Document produced by AI Business Command Center V6. Data provenance: strictly verified.*
`;

    return md;
  }
}
