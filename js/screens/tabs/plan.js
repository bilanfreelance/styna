// Вкладка «План»
import { html } from '../../lib/html.js';
import { Plan } from '../../ui/plan.js';
import { navigate } from '../../lib/router.js';

export function PlanTab({ b, query }) {
  return html`<${Plan} b=${b} editable=${true} entryId=${query.entry || null} onAddPhoto=${() => navigate(`/o/${b.object.id}/entry?hidden=1`)} />
    <p class="help mt12">Мітки з фото проводки й труб потрапляють у паспорт ремонту: клієнт натискає на місце й бачить, що в стіні, перш ніж свердлити.</p>`;
}
