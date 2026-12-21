import { assetLinks } from '@runlime/shared/community';

/** Android App Links (21-12): lets the installed app open this website's race links. Public by design. */
export const dynamic = 'force-static';
export const GET = () => Response.json(assetLinks());
