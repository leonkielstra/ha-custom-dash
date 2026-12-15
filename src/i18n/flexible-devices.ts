import { languageOf } from './strings';

const en = {
  title: 'Flexible Devices',
  description: 'Manage reusable switches from the device or hardware view.',
  devices: 'Functional devices',
  hardware: 'Hardware',
  assigned: 'Assigned',
  free: 'Free',
  available: 'Available',
  unavailable: 'Unavailable',
  assignedUnavailable: 'Assigned and unavailable',
  unassigned: 'Unassigned',
  missing: 'Assigned switch missing',
  noDevices: 'No functional devices. Create one in the integration settings.',
  noHardware: 'No eligible switches have the hardware pool label.',
  missingPool: 'The Flexible Devices hardware pool is unavailable.',
  showInactive: 'Show unassigned devices',
  selectDevice: 'Assign to a device',
  changeAssignment: 'Change assignment',
  remove: 'Unassign',
  confirm: 'Confirm change',
  cancel: 'Cancel',
  consequence:
    'Home Assistant turns off the previous switch before it changes the assignment.',
  loading: 'Changing assignment…',
  success: 'Assignment saved.',
  failure: 'The assignment failed.',
  admin: 'Only administrators can change assignments.',
  details: 'Entity details',
};
const nl: typeof en = {
  title: 'Flexible Devices',
  description:
    'Beheer herbruikbare schakelaars vanuit het apparaat- of hardwareoverzicht.',
  devices: 'Functionele apparaten',
  hardware: 'Hardware',
  assigned: 'Toegewezen',
  free: 'Vrij',
  available: 'Beschikbaar',
  unavailable: 'Niet beschikbaar',
  assignedUnavailable: 'Toegewezen en niet beschikbaar',
  unassigned: 'Niet toegewezen',
  missing: 'Toegewezen schakelaar ontbreekt',
  noDevices:
    'Geen functionele apparaten. Maak er een aan in de integratie-instellingen.',
  noHardware:
    'Geen geschikte schakelaars hebben het label van de hardwarepool.',
  missingPool: 'De hardwarepool van Flexible Devices is niet beschikbaar.',
  showInactive: 'Niet-toegewezen apparaten tonen',
  selectDevice: 'Toewijzen aan een apparaat',
  changeAssignment: 'Toewijzing wijzigen',
  remove: 'Ontkoppelen',
  confirm: 'Wijziging bevestigen',
  cancel: 'Annuleren',
  consequence:
    'Home Assistant schakelt de vorige schakelaar uit voordat de toewijzing verandert.',
  loading: 'Toewijzing wijzigen…',
  success: 'Toewijzing opgeslagen.',
  failure: 'De toewijzing is mislukt.',
  admin: 'Alleen beheerders kunnen toewijzingen wijzigen.',
  details: 'Entiteitsdetails',
};

export const flexibleText = (language?: string) =>
  languageOf(language) === 'nl' ? nl : en;
