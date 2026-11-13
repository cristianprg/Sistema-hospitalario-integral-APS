export type Role = 'admin' | 'admisiones' | 'medico' | 'urgencias';
export type Priority = 'alta' | 'media' | 'baja';
export type EmergencyStatus = 'en_espera' | 'en_atencion' | 'finalizada';
export type EpisodeStatus = 'abierto' | 'cerrado';
export type EpisodeType = 'consulta' | 'urgencia' | 'hospitalizacion';
export type Sex = 'Femenino' | 'Masculino' | 'Otro';
export type DocumentType = 'DNI' | 'CE' | 'Pasaporte';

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
  };
  priorityQueue: Emergency[];
  doctors: Doctor[];
  recentPatients: Patient[];
}
