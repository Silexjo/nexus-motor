import type { CarType } from "./car-svg";
import type { StageId } from "./stages";

export interface Task {
  t: string;
  done: boolean;
}

export interface LogEntry {
  t: string;
  m: string;
}

export interface Vehicle {
  id: string;
  plate: string;
  brand: string;
  model: string;
  year?: number;
  phase?: number;
  type?: CarType;
  color: string;
  colorName: string;
  client: string;
  phone: string;
  mech: string;
  pont: number;
  stage: StageId;
  promised: string;
  late?: boolean;
  urgent?: boolean;
  arrival: string;
  km: number;
  request: string;
  tasks: Task[];
  /** minutes estimées / passées */
  est: number;
  spent: number;
  block?: string;
  /** créneau en heures décimales [début, fin] */
  slot: [number, number] | null;
  amount: number;
  isNew?: boolean;
  log: LogEntry[];
  /** Liens vers le client, la fiche véhicule et les documents */
  clientId?: string;
  carId?: string;
  quoteId?: string;
  invoiceId?: string;
  /** Jour du rendez-vous (AAAA-MM-JJ) */
  day?: string;
}
