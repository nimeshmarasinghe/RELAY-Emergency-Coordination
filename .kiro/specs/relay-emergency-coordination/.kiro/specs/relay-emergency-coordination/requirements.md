# Requirements Document

## Introduction

RELAY is an offline-first emergency coordination Progressive Web App. It enables community volunteers, emergency coordinators, and local organizations to manage incidents, share announcements, register and match resources, and exchange information via QR codes â€” all without requiring internet connectivity. RELAY is a coordination and demonstration tool; it does not replace emergency services and makes no claims about live data synchronization between devices.

## Glossary

- **App**: The RELAY Progressive Web App running in the user's browser.
- **Dashboard**: The home screen presenting a summary of active incidents, available resources, and outstanding requests.
- **Incident**: A recorded emergency event with a title, description, location, severity level, category, and timestamp.
- **Announcement**: A broadcast message with a priority level and timestamp, visible to all users of the local instance.
- **Resource**: A registered item (such as water, food, medicine, transportation, or shelter) with a type, quantity, availability status, location, and contact information.
- **Request**: A recorded need for a specific resource type and quantity at a given location and priority.
- **Matcher**: The module that evaluates open requests against available resources and produces ranked match results.
- **Match_Result**: The output of the Matcher for a single request, containing the matched resource, a numeric score, and a plain-language explanation.
- **QR_Generator**: The module that encodes selected incident or resource data into a QR code image.
- **QR_Scanner**: The module that reads a QR code using the device camera or a manually entered string.
- **Storage**: The IndexedDB-backed persistence module that reads and writes all application data locally.
- **Service_Worker**: The browser service worker that caches application assets for offline use.
- **PWA**: Progressive Web App â€” a web application installable on a device and capable of running without internet access after the initial load.
- **Severity**: An ordered scale of incident urgency: Low, Medium, High, or Critical.
- **Priority**: An ordered scale of announcement or request urgency: Low, Medium, High, or Urgent.
- **Demo_Data**: A predefined set of sample incidents, announcements, and resources loaded on first launch to illustrate application functionality.

---

## Requirements

### Requirement 1: Dashboard Overview

**User Story:** As an emergency coordinator, I want a dashboard that summarizes active incidents, available resources, and outstanding requests, so that I can assess the current situation at a glance.

#### Acceptance Criteria

1. THE Dashboard SHALL display the total count of active (non-closed) incidents.
2. THE Dashboard SHALL display the total count of available resources across all resource types.
3. THE Dashboard SHALL display the total count of open requests that have not yet been fulfilled.
4. WHEN the App loads, THE Dashboard SHALL render within 2 seconds on a device that has previously cached application assets.
5. WHEN any incident, resource, or request is created, updated, or removed, THE Dashboard SHALL update its summary counts without requiring a full page reload.
6. THE Dashboard SHALL display the current online or offline connectivity status of the device in a clearly visible location.
7. WHILE the device is offline, THE Dashboard SHALL display an offline indicator that remains visible until connectivity is restored.
8. THE Dashboard SHALL display a visual chart or graph summarizing incidents by severity category.
9. THE Dashboard SHALL display a visual chart or graph summarizing resources by type.
10. WHEN no active incidents exist, THE Dashboard SHALL display an empty-state message indicating that no incidents have been recorded.

---

### Requirement 2: Incident Management

**User Story:** As a community volunteer, I want to create, view, update, and close incidents, so that the team has an accurate record of ongoing emergencies.

#### Acceptance Criteria

1. THE App SHALL provide a form for creating a new incident with the following required fields: title, description, location, severity (Low / Medium / High / Critical), category, and timestamp.
2. WHEN a user submits the incident creation form with all required fields valid, THE Storage SHALL persist the new incident locally.
3. IF the user submits the incident creation form with one or more required fields empty or invalid, THEN THE App SHALL display a field-level validation error message and SHALL NOT save the incident.
4. THE App SHALL display a list of all incidents sorted by timestamp in descending order by default.
5. WHEN a user selects an incident from the list, THE App SHALL display all fields of that incident in a detail view.
6. THE App SHALL provide an edit action on each incident that pre-populates the edit form with the current field values.
7. WHEN a user submits valid edits to an incident, THE Storage SHALL update the stored incident and THE App SHALL reflect the changes in the incident list and detail view.
8. THE App SHALL provide a close action on each active incident.
9. WHEN a user confirms the close action, THE Storage SHALL mark the incident status as closed and THE Dashboard SHALL update its active incident count.
10. THE App SHALL allow filtering the incident list by severity level.
11. THE App SHALL allow filtering the incident list by open or closed status.
12. WHEN the App is first launched and no incidents exist, THE Storage SHALL load Demo_Data containing at least five incidents spanning all four severity levels.

---

### Requirement 3: Announcements

**User Story:** As an emergency coordinator, I want to create and display emergency announcements with priority levels and timestamps, so that volunteers receive timely, clearly ranked information.

#### Acceptance Criteria

1. THE App SHALL provide a form for creating a new announcement with the following required fields: message text, priority (Low / Medium / High / Urgent), and an auto-generated timestamp.
2. WHEN a user submits the announcement form with all required fields valid, THE Storage SHALL persist the new announcement locally.
3. IF the user submits the announcement form with the message text empty, THEN THE App SHALL display a validation error and SHALL NOT save the announcement.
4. THE App SHALL display a list of all announcements sorted by timestamp in descending order.
5. WHEN displaying each announcement, THE App SHALL render a visual priority indicator (such as a color-coded badge or icon) that distinguishes the four priority levels.
6. THE App SHALL display the creation timestamp of each announcement in a human-readable format.
7. WHEN the announcement list is empty, THE App SHALL display an empty-state message.
8. WHEN the App is first launched and no announcements exist, THE Storage SHALL load Demo_Data containing at least three announcements at varied priority levels.

---

### Requirement 4: Resource Management

**User Story:** As a community volunteer, I want to register, update, and remove resources such as water, food, medicine, transportation, and shelter, so that coordinators know what is available.

#### Acceptance Criteria

1. THE App SHALL provide a form for registering a new resource with the following required fields: resource type (Water / Food / Medicine / Transportation / Shelter), description, quantity (a positive integer), unit, location, and contact information.
2. WHEN a user submits the resource registration form with all required fields valid, THE Storage SHALL persist the new resource with an availability status of Available.
3. IF the user submits the resource registration form with any required field empty or invalid, THEN THE App SHALL display a field-level validation error and SHALL NOT save the resource.
4. THE App SHALL display a list of all registered resources showing type, quantity, unit, location, and availability status.
5. THE App SHALL provide an edit action on each resource that pre-populates the edit form with the current field values.
6. WHEN a user submits valid edits to a resource, THE Storage SHALL update the stored resource and THE App SHALL reflect the changes in the resource list.
7. THE App SHALL provide a remove action on each resource.
8. WHEN a user confirms the remove action, THE Storage SHALL delete the resource and THE App SHALL remove it from the resource list.
9. THE App SHALL allow filtering the resource list by resource type.
10. THE App SHALL allow filtering the resource list by availability status (Available / Unavailable).
11. WHEN the App is first launched and no resources exist, THE Storage SHALL load Demo_Data containing at least eight resources spanning all five resource types.

---

### Requirement 5: Intelligent Resource Matching

**User Story:** As an emergency coordinator, I want the system to match open requests against available resources, so that I can quickly identify the best resource to fulfil each request.

#### Acceptance Criteria

1. THE App SHALL provide a form for submitting a resource request with the following required fields: required resource type, required quantity, location, and priority (Low / Medium / High / Urgent).
2. WHEN a user submits a valid resource request, THE Storage SHALL persist the request and THE Matcher SHALL evaluate it against all resources with an availability status of Available.
3. THE Matcher SHALL score each candidate resource using a deterministic algorithm that considers, in order: resource type match, quantity sufficiency, proximity of resource location to request location, and request priority.
4. WHEN the Matcher produces results for a request, THE App SHALL display the top-ranked matching resources in descending score order.
5. WHEN displaying each Match_Result, THE App SHALL render a plain-language explanation stating why that resource was selected and what scoring criteria it satisfied.
6. WHEN no available resource matches the requested type, THE App SHALL display a message stating that no matching resources are currently available.
7. THE App SHALL NOT claim that a matched resource has been dispatched, delivered, or confirmed by any external party.
8. THE App SHALL NOT contact any external service or emergency responder automatically as part of the matching process.
9. WHEN a coordinator marks a Match_Result as fulfilled, THE Storage SHALL update the matched resource's availability status to Unavailable and SHALL mark the request as fulfilled.
10. THE App SHALL allow filtering the request list by fulfillment status (Open / Fulfilled).

---

### Requirement 6: QR Information Exchange

**User Story:** As a community volunteer, I want to generate and scan QR codes containing incident or resource information, so that I can share data with others without an internet connection.

#### Acceptance Criteria

1. THE App SHALL provide a QR code generation action on each incident detail view that produces a QR code image encoding the incident's title, location, severity, category, and description.
2. THE App SHALL provide a QR code generation action on each resource detail view that produces a QR code image encoding the resource's type, quantity, unit, location, and contact information.
3. THE QR_Generator SHALL encode only the fields listed in criteria 1 and 2 and SHALL NOT include personal identity information beyond the contact field the user explicitly provided.
4. WHEN a QR code is generated, THE App SHALL display the QR code image in a modal or dedicated view that the user can screenshot or share.
5. WHERE the browser supports camera access, THE App SHALL provide a QR code scanning action that activates the device camera and reads a RELAY-formatted QR code.
6. WHEN the QR_Scanner successfully decodes a QR code, THE App SHALL display the decoded data in a preview form before saving.
7. WHEN the user confirms import of decoded QR data, THE Storage SHALL save the imported record as a new incident or resource as appropriate.
8. THE App SHALL provide a manual import fallback that accepts a text string in place of a camera scan, for environments where camera access is unavailable.
9. IF the decoded or manually entered import string does not conform to the expected RELAY data format, THEN THE App SHALL display a descriptive validation error and SHALL NOT save the record.
10. THE App SHALL NOT transmit QR code data to any external server.

---

### Requirement 7: Offline-First Functionality

**User Story:** As an emergency coordinator, I want the application to function without internet access after the initial load, so that I can coordinate during connectivity outages.

#### Acceptance Criteria

1. THE App SHALL register a Service_Worker that caches all HTML, CSS, JavaScript, and static asset files required to render and operate the application.
2. WHEN a device that has previously loaded the App loses internet connectivity, THE Service_Worker SHALL serve cached assets so that the App continues to load and operate.
3. THE Storage SHALL use IndexedDB as the sole persistence mechanism for all application data, including incidents, announcements, resources, and requests.
4. WHILE the device is offline, THE App SHALL allow creation, viewing, editing, and deletion of incidents, announcements, resources, and requests using locally stored data only.
5. WHILE the device is offline, THE App SHALL allow resource matching and QR code generation using locally stored data only.
6. WHEN the device transitions from online to offline, THE App SHALL update the connectivity status indicator within 3 seconds.
7. WHEN the device transitions from offline to online, THE App SHALL update the connectivity status indicator within 3 seconds.
8. THE App SHALL NOT display any message or indicator claiming that locally stored data has been synchronized with another device or a remote server.
9. THE App SHALL provide a PWA manifest file that enables installation on supported desktop and mobile devices.
10. WHEN a user installs the App on their device, THE App SHALL be launchable from the device home screen or app launcher without opening a browser address bar.

---

### Requirement 8: User Interface and Accessibility

**User Story:** As any user, I want a professional, accessible, and responsive interface, so that I can use RELAY effectively on any device and in stressful conditions.

#### Acceptance Criteria

1. THE App SHALL apply a consistent design system using a dark navy background, teal primary accent color, and emergency orange used only for high-severity or urgent indicators.
2. THE App SHALL use a responsive layout that renders correctly on screens with a minimum width of 320 px and a maximum width of 1920 px without horizontal scrolling.
3. THE App SHALL provide keyboard navigation for all interactive elements, including forms, buttons, lists, and modals.
4. THE App SHALL provide ARIA labels or roles for all interactive elements that do not have visible text labels.
5. THE App SHALL maintain a color contrast ratio of at least 4.5:1 between text and background for all body text, as required by WCAG 2.1 Level AA.
6. WHEN a form submission fails validation, THE App SHALL move focus to the first invalid field and announce the error to screen reader software.
7. THE App SHALL display a non-empty empty-state message in every list view when that list contains no items.
8. WHEN a destructive action (such as removing a resource or closing an incident) is triggered, THE App SHALL require explicit user confirmation before executing the action.
9. THE App SHALL display a loading indicator when an asynchronous operation (such as a Storage read or write) takes longer than 300 ms.
10. THE App SHALL provide navigation to all major sections (Dashboard, Incidents, Announcements, Resources, Matching, QR Exchange) from a persistent navigation element visible on all screens.

---

### Requirement 9: Data Integrity and Safety

**User Story:** As a user, I want all data operations to be validated and all safety constraints to be enforced, so that the application never misleads me about its capabilities.

#### Acceptance Criteria

1. THE Storage SHALL validate the type and presence of all required fields before persisting any incident, announcement, resource, or request record.
2. IF a Storage write operation fails, THEN THE App SHALL display a descriptive error message and SHALL NOT present the failed record as successfully saved.
3. THE App SHALL NOT include any user interface element, label, or message that implies the App can contact emergency services, dispatch resources, or synchronize data with other devices.
4. WHEN Demo_Data is loaded on first launch, THE App SHALL display a visible notice informing the user that the displayed data is sample data for demonstration purposes.
5. THE App SHALL validate that quantity fields accept only positive integers and SHALL display an error for zero or negative values.
6. THE App SHALL sanitize all user-entered text before rendering it in the DOM to prevent cross-site scripting.
7. IF the browser does not support IndexedDB, THEN THE App SHALL display an informational message explaining that persistent storage is unavailable and SHALL NOT attempt data operations that would silently fail.
8. IF the browser does not support Service Workers, THEN THE App SHALL display an informational message explaining that offline functionality is unavailable but SHALL continue to operate in online mode.
