import { Icon } from '@/shared/components/ui/Icon';
import { useSite } from '@/shared/context/SiteContext';

/** Live support contacts (WhatsApp, phone, email) from GET /settings/public. */
export function SupportContacts() {
  const { whatsappNumber, contactPhone, contactPhoneDisplay, contactEmail } = useSite();
  return (
    <>
      <a href={`https://wa.me/${whatsappNumber}`} target="_blank" rel="noopener">
        WhatsApp
      </a>
      , call <a href={`tel:${contactPhone.replace(/\s/g, '')}`}>{contactPhoneDisplay}</a> or email{' '}
      <a href={`mailto:${contactEmail}`}>{contactEmail}</a>
    </>
  );
}

/** Shown in place of a reference number when the API accepted a request but returned none. */
export function MissingReferenceNotice({ subject }: { subject: string }) {
  return (
    <div className="callout" style={{ marginTop: 22 }} role="status">
      <Icon name="circle-alert" />
      <span>
        <b>We couldn’t show your reference number.</b> We have your {subject}, so please don’t send
        it again. To get your reference, contact us on <SupportContacts />.
      </span>
    </div>
  );
}
