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
};
