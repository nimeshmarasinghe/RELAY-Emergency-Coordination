import { getAll, saveAnnouncement, ValidationError } from '../services/storageService.js';
import { on, off } from '../eventBus.js';
import * as toast from '../components/toast.js';
import {
  el, btn, heading, makeField, showFieldErrors,
  badge, dateText, emptyMessage, errorText
} from './pageHelpers.js';

const PRIORITY_CLASS = {
  Urgent: 'priority-urgent',
  High:   'priority-high',
  Medium: 'priority-medium',
  Low:    'priority-low',
};

export function init(container) {
  let records = [];

  async function load() {
    try {
      records = await getAll('announcements');
      render();
    } catch (error) {
      toast.show(errorText(error), 'error');
    }
  }

  function render() {
    container.replaceChildren();

    const actionsEl = el('div');
    actionsEl.appendChild(btn('+ New Announcement', renderForm, 'button', 'primary'));

    heading(container, 'Announcements', 'Community updates and emergency alerts.', actionsEl);

    records.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));

    if (!records.length) {
      container.appendChild(emptyMessage('No announcements have been posted yet.'));
      return;
    }

    const list = el('div');
    list.className = 'announcement-list';

    records.forEach(record => {
      const card = el('article');
      card.className = `announcement-card ${PRIORITY_CLASS[record.priority] || ''}`;

      const header = el('div');
      header.className = 'announcement-card-header';

      const badgeEl = badge(record.priority);
      header.appendChild(badgeEl);

      const time = el('time', dateText(record.timestamp));
      time.className = 'announcement-timestamp';
      if (record.timestamp) time.setAttribute('datetime', new Date(record.timestamp).toISOString());
      header.appendChild(time);

      const message = el('p', record.message);
      message.className = 'announcement-message';

      card.append(header, message);
      list.appendChild(card);
    });

    container.appendChild(list);
  }

  function renderForm() {
    container.replaceChildren();

    const back = el('button', '← Back to Announcements');
    back.className = 'back-link';
    back.addEventListener('click', load);
    container.appendChild(back);

    heading(container, 'New Announcement', 'Share an update with the community.');

    const formCard = el('div');
    formCard.className = 'form-card';

    const form = el('form');
    form.noValidate = true;

    const message  = makeField(form, 'Message', 'message', '', 'textarea');
    const priority = makeField(form, 'Priority', 'priority', 'Medium', 'select',
      ['Low', 'Medium', 'High', 'Urgent']);

    const actions = el('div');
    actions.className = 'form-actions';
    const submit = btn('Publish Announcement', () => {}, 'submit', 'primary');
    const cancel = btn('Cancel', load, 'button', 'secondary');
    actions.append(submit, cancel);
    form.appendChild(actions);

    form.addEventListener('submit', async event => {
      event.preventDefault();
      try {
        await saveAnnouncement({
          message: message.value.trim(),
          priority: priority.value
        });
        toast.show('Announcement published.', 'success');
        await load();
      } catch (error) {
        if (error instanceof ValidationError) showFieldErrors(form, error.fields);
        else toast.show(errorText(error), 'error');
      }
    });

    formCard.appendChild(form);
    container.appendChild(formCard);
  }

  const handleChange = event => {
    if (event?.store === 'announcements') load();
  };

  on('data:changed', handleChange);
  load();
  return () => off('data:changed', handleChange);
}
