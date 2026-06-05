export interface MaterialInward {
  Entry_ID: string;
  entryId?: string;
  Project_ID: string;
  projectId?: string;
  Project_Name?: string;
  projectName?: string;
  Material_Name: string;
  materialName?: string;
  Quantity: number;
  quantity?: number;
  Unit: string;
  unit?: string;
  Challan_Number?: string;
  challanNo?: string;
  Vendor?: string;
  Entry_Date?: string;
  entryDate?: string;
  Remarks?: string;
  [k: string]: any;
}

export interface MaterialOutward {
  Entry_ID: string;
  entryId?: string;
  Project_ID: string;
  projectId?: string;
  Project_Name?: string;
  projectName?: string;
  Material_Name: string;
  materialName?: string;
  Quantity: number;
  quantity?: number;
  Unit: string;
  unit?: string;
  Used_For?: string;
  Entry_Date?: string;
  entryDate?: string;
  Remarks?: string;
  [k: string]: any;
}

export interface InventorySummary {
  projectId: string;
  projectName?: string;
  material: string;
  unit: string;
  totalInward: number;
  totalOutward: number;
  availableStock: number;
  lastUpdated?: string;
}

export interface InventoryLedger {
  inward: MaterialInward[];
  outward: MaterialOutward[];
}
