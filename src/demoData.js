
import {
  saveIncident,
  saveAnnouncement,
  saveResource,
} from './services/storageService.js';

export async function seed() {
  const incidents = [
    {
      title: 'Flooding near Riverside Bridge',
      description: 'Fictional demonstration: rising water has affected several nearby homes.',
      location: 'Demo Riverside District',
      severity: 'Critical',
      category: 'Flood',
      status: 'Open',
    },
    {
      title: 'Temporary power outage',
      description: 'Fictional demonstration: several streets have lost electricity.',
      location: 'Demo North Quarter',
      severity: 'High',
      category: 'Infrastructure',
      status: 'Open',
    },
    {
      title: 'Medical supplies running low',
      description: 'Fictional demonstration: a community aid point needs additional supplies.',
      location: 'Demo Central Square',
      severity: 'Medium',
      category: 'Medical',
      status: 'Open',
    },
    {
      title: 'Blocked access road',
      description: 'Fictional demonstration: debris is blocking a minor access road.',
      location: 'Demo East Village',
      severity: 'Low',
      category: 'Transport',
      status: 'Closed',
    },
    {
      title: 'Shelter capacity exceeded',
      description: 'Fictional demonstration: a temporary shelter requires additional space.',
      location: 'Demo South District',
      severity: 'High',
      category: 'Shelter',
      status: 'Open',
    },
  ];

  const announcements = [
    {
      message: 'DEMO NOTICE: A temporary community support point is open at Demo Central Square.',
      priority: 'Urgent',
    },
    {
      message: 'DEMO NOTICE: Water distribution is available at Demo Riverside District.',
      priority: 'High',
    },
    {
      message: 'DEMO NOTICE: Volunteers can register at the Demo North Quarter coordination point.',
      priority: 'Medium',
    },
  ];

  const resources = [
    {
      type: 'Water',
      description: 'Bottled drinking water for demonstration distribution',
      quantity: 200,
      unit: 'bottles',
      location: 'Demo Riverside District',
      contact: 'demo-water@example.invalid',
      status: 'Available',
    },
    {
      type: 'Water',
      description: 'Clean drinking water containers',
      quantity: 40,
      unit: 'containers',
      location: 'Demo North Quarter',
      contact: 'demo-water-north@example.invalid',
      status: 'Available',
    },
    {
      type: 'Food',
      description: 'Packed emergency meal kits',
      quantity: 100,
      unit: 'kits',
      location: 'Demo Central Square',
      contact: 'demo-food@example.invalid',
      status: 'Available',
    },
    {
      type: 'Food',
      description: 'Non-perishable food parcels',
      quantity: 60,
      unit: 'parcels',
      location: 'Demo South District',
      contact: 'demo-food-south@example.invalid',
      status: 'Available',
    },
    {
      type: 'Medicine',
      description: 'Basic first-aid supply packs',
      quantity: 25,
      unit: 'packs',
      location: 'Demo East Village',
      contact: 'demo-medical@example.invalid',
      status: 'Available',
    },
    {
      type: 'Medicine',
      description: 'General medical supply boxes',
      quantity: 15,
      unit: 'boxes',
      location: 'Demo Central Square',
      contact: 'demo-medical-central@example.invalid',
      status: 'Available',
    },
    {
      type: 'Transportation',
      description: 'Volunteer transport vehicles',
      quantity: 4,
      unit: 'vehicles',
      location: 'Demo North Quarter',
      contact: 'demo-transport@example.invalid',
      status: 'Available',
    },
    {
      type: 'Shelter',
      description: 'Temporary family accommodation spaces',
      quantity: 30,
      unit: 'spaces',
      location: 'Demo South District',
      contact: 'demo-shelter@example.invalid',
      status: 'Available',
    },
  ];

  for (const incident of incidents) {
    await saveIncident(incident);
  }

  for (const announcement of announcements) {
    await saveAnnouncement(announcement);
  }

  for (const resource of resources) {
    await saveResource(resource);
  }
}
