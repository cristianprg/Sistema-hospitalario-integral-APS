import type { Role } from '../types';

const CLINICAL_ROLES: Role[] = ['admin', 'urgencias', 'medico'];
const ADMISSION_ROLES: Role[] = ['admin', 'admisiones'];
const EMERGENCY_CREATOR_ROLES: Role[] = ['admin', 'admisiones', 'urgencias'];

export const can = {
  managePatients: (role?: Role) => Boolean(role && ADMISSION_ROLES.includes(role)),
  createEpisode: (role?: Role) =>
    Boolean(role && ['admin', 'admisiones', 'urgencias'].includes(role)),
  createEmergency: (role?: Role) =>
    Boolean(role && EMERGENCY_CREATOR_ROLES.includes(role)),
  triage: (role?: Role) => Boolean(role && CLINICAL_ROLES.includes(role)),
  assignDoctor: (role?: Role) => Boolean(role && CLINICAL_ROLES.includes(role)),
  changeEmergencyStatus: (role?: Role) =>
    Boolean(role && CLINICAL_ROLES.includes(role)),
  manageHospitalization: (role?: Role) =>
    Boolean(role && ADMISSION_ROLES.includes(role)),
  dischargePatient: (role?: Role) =>
    Boolean(role && ['admin', 'admisiones', 'medico'].includes(role)),
  recordAttention: (role?: Role) => Boolean(role && ['admin', 'medico'].includes(role)),
  requestLab: (role?: Role) =>
    Boolean(role && ['admin', 'medico', 'urgencias'].includes(role)),
  completeLab: (role?: Role) => Boolean(role && ['admin', 'medico'].includes(role)),
  managePharmacy: (role?: Role) => Boolean(role && ['admin'].includes(role)),
  dispenseMedication: (role?: Role) =>
    Boolean(role && ['admin', 'medico'].includes(role)),
  viewAudit: (role?: Role) => Boolean(role && ['admin'].includes(role)),
};
