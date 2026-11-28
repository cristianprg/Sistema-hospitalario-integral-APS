export type Role = 'admin' | 'admisiones' | 'medico' | 'urgencias';
export type Priority = 'alta' | 'media' | 'baja';
export type EmergencyStatus = 'en_espera' | 'en_atencion' | 'finalizada';
export type EpisodeStatus = 'abierto' | 'cerrado';
export type EpisodeType = 'consulta' | 'urgencia' | 'hospitalizacion';
export type Sex = 'Femenino' | 'Masculino' | 'Otro';
export type DocumentType = 'DNI' | 'CE' | 'Pasaporte';
export type BedStatus = 'disponible' | 'ocupada';
export type HospitalizationStatus = 'activa' | 'alta';

export interface User {
  id: number;
  username: string;
  fullName: string;
  role: Role;
  specialty: string | null;
}

export interface Episode {
  id: number;
  episodeNumber: string;
  patientId: number;
  type: EpisodeType;
  reason: string;
  status: EpisodeStatus;
  openedAt: string;
  closedAt: string | null;
  createdByName: string | null;
  emergencyId: number | null;
  emergencyPriority: Priority | null;
  emergencyStatus: EmergencyStatus | null;
}

export interface Patient {
  id: number;
  medicalRecordNumber: string;
  documentType: DocumentType;
  documentNumber: string;
  firstName: string;
  lastName: string;
  birthDate: string;
  sex: Sex;
  phone: string | null;
  email: string | null;
  address: string | null;
  bloodType: string | null;
  allergies: string | null;
  createdAt: string;
  updatedAt: string;
  age: number;
  openEpisodes: number;
  hospitalizationId: number | null;
  admittedAt: string | null;
  bedCode: string | null;
  roomName: string | null;
  episodes?: Episode[];
}

export interface PatientPayload {
  documentType: DocumentType;
  documentNumber: string;
  firstName: string;
  lastName: string;
  birthDate: string;
  sex: Sex;
  phone: string;
  email: string;
  address: string;
  bloodType: string;
  allergies: string;
}

export interface Emergency {
  id: number;
  priority: Priority;
  status: EmergencyStatus;
  reason: string;
  notes: string | null;
  arrivedAt: string;
  assignedAt: string | null;
  finishedAt: string | null;
  updatedAt: string;
  patientId: number;
  medicalRecordNumber: string;
  firstName: string;
  lastName: string;
  birthDate: string;
  documentNumber: string;
  sex: Sex;
  patientAge: number;
  waitMinutes: number;
  episodeId: number;
  episodeNumber: string;
  assignedDoctorId: number | null;
  doctorName: string | null;
  doctorSpecialty: string | null;
  createdById: number | null;
  createdByName: string | null;
}

export interface Doctor {
  id: number;
  fullName: string;
  specialty: string | null;
  activeCases: number;
  capacity: number;
  available: boolean;
}

export interface DashboardSummary {
  stats: {
    patients: number;
    openEpisodes: number;
    waiting: number;
    inAttention: number;
    finishedToday: number;
    highPriorityWaiting: number;
    totalDoctors: number;
    availableDoctors: number;
    totalBeds: number;
    availableBeds: number;
    hospitalized: number;
    pendingResults: number;
    completedResultsToday: number;
    lowStockMedications: number;
    unreadNotifications: number;
  };
  priorityQueue: Emergency[];
  doctors: Doctor[];
  recentPatients: Patient[];
}

export interface Bed {
  id: number;
  code: string;
  status: BedStatus;
  roomId: number;
  roomName: string;
  floor: string | null;
  hospitalizationId: number | null;
  patientId: number | null;
  episodeId: number | null;
  reason: string | null;
  admittedAt: string | null;
  firstName: string | null;
  lastName: string | null;
  medicalRecordNumber: string | null;
  birthDate: string | null;
  sex: Sex | null;
  episodeNumber: string | null;
  patientAge: number | null;
  patientName: string | null;
}

export interface Room {
  id: number;
  name: string;
  floor: string | null;
  beds: Bed[];
}

export interface ActiveHospitalization {
  id: number;
  patientId: number;
  patientName: string;
  medicalRecordNumber: string;
  patientAge: number;
  sex: Sex;
  episodeId: number;
  episodeNumber: string;
  bedId: number;
  bedCode: string;
  roomId: number;
  roomName: string;
  floor: string | null;
  reason: string;
  admittedAt: string;
}

export interface BedBoard {
  rooms: Room[];
  active: ActiveHospitalization[];
  stats: {
    totalBeds: number;
    availableBeds: number;
    occupiedBeds: number;
  };
}

export interface Hospitalization {
  id: number;
  patientId: number;
  episodeId: number;
  bedId: number;
  status: HospitalizationStatus;
  reason: string;
  notes: string | null;
  admittedAt: string;
  dischargedAt: string | null;
  firstName: string;
  lastName: string;
  patientName: string;
  medicalRecordNumber: string;
  birthDate: string;
  sex: Sex;
  patientAge: number;
  episodeNumber: string;
  bedCode: string;
  roomId: number;
  roomName: string;
  floor: string | null;
  createdByName: string | null;
  dischargedByName: string | null;
}

export interface MedicalAttention {
  id: number;
  patientId: number;
  episodeId: number;
  doctorId: number;
  diagnosis: string;
  observations: string | null;
  orders: string | null;
  createdAt: string;
  doctorName: string;
  doctorSpecialty: string | null;
  firstName: string;
  lastName: string;
  medicalRecordNumber: string;
  episodeNumber: string;
  episodeType: EpisodeType;
  episodeStatus: EpisodeStatus;
}

export type LabStatus = 'pendiente' | 'en_proceso' | 'completado';
export type LabPriority = 'rutina' | 'urgente';

export interface LabRequest {
  id: number;
  testName: string;
  priority: LabPriority;
  status: LabStatus;
  result: string | null;
  observations: string | null;
  requestedAt: string;
  completedAt: string | null;
  patientId: number;
  medicalRecordNumber: string;
  firstName: string;
  lastName: string;
  birthDate: string;
  episodeId: number | null;
  episodeNumber: string | null;
  requestedById: number | null;
  requestedByName: string | null;
  completedById: number | null;
  completedByName: string | null;
}

export interface Medication {
  id: number;
  name: string;
  presentation: string | null;
  unit: string;
  stock: number;
  minStock: number;
  active: boolean;
  lowStock: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface MedicationMovement {
  id: number;
  type: 'entrada' | 'salida';
  quantity: number;
  reason: string | null;
  createdAt: string;
  medicationId: number;
  medicationName: string;
  unit: string;
  patientId: number | null;
  firstName: string | null;
  lastName: string | null;
  medicalRecordNumber: string | null;
  createdById: number | null;
  createdByName: string | null;
}

export interface InternalNotification {
  id: number;
  title: string;
  message: string;
  type: 'info' | 'alerta' | 'exito';
  module: string | null;
  link: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface AuditEntry {
  id: number;
  userId: number | null;
  username: string | null;
  action: string;
  module: string;
  resource: string | null;
  resourceId: number | null;
  detail: string | null;
  createdAt: string;
  userFullName: string | null;
}
