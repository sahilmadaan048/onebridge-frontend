import { Alert } from 'react-native';
import { Participant, FeatureFlags, Ledger } from '../types';
import { apiClient } from '../api/apiClient';
import { config } from '../api/config';
import { showToast } from './toast';

/**
 * Shared entry point for starting a two-party bridge call from any screen
 * (contacts quick-call, new-call form, room builder).
 *
 * Flow: the current user is Speaker A (their number comes from Profile →
 * "My phone number"); the chosen contact is Speaker B. We trigger the backend's
 * real `setu/start-browser` endpoint (which Twilio-calls both numbers at once)
 * and return a callId to route to `/call/<callId>`.
 *
 * Callers own the `callDraft` store (so the live screen shows the right
 * participants) — this helper only handles validation + the network trigger.
 *
 * In mock mode no network call happens and a synthetic callId is returned, so
 * the whole flow is demoable offline.
 */
export interface StartArgs {
  myPhone: string;
  myLanguage: string;
  speakerB: Participant;
  features: FeatureFlags;
  personaId?: string;
  /** Override Speaker A's number/language (e.g. the New Call form where A is typed). Defaults to the host. */
  speakerAPhone?: string;
  speakerALang?: string;
}

const CALL_SUCCESS_MESSAGE =
  'Calling both phones now — please answer both to start the AI conversation.';

export async function beginBridgeCall(args: StartArgs): Promise<string | null> {
  const { myPhone, myLanguage, speakerB, features, personaId } = args;
  const speakerAPhone = args.speakerAPhone ?? myPhone;
  const speakerALang = args.speakerALang ?? myLanguage;

  if (!config.useMock && speakerAPhone.trim().length < 6) {
    Alert.alert(
      'Add Speaker A’s number',
      'OneBridge calls Speaker A as the first leg to bridge the call. Set "My phone number" in Profile or enter it on the New Call form.'
    );
    return null;
  }

  try {
    const res = await apiClient.startBridgeCall(speakerAPhone, speakerB.phone, {
      features,
      personaId,
      speakerALang,
      speakerBLang: speakerB.lang,
    });

    if (!res.ok) {
      showToast(res.raw?.trim() || 'Could not start the call. Please try again.');
      return null;
    }
    showToast(CALL_SUCCESS_MESSAGE);
    return res.callId;
  } catch (e) {
    showToast(
      'Could not reach the backend. Check it is running and EXPO_PUBLIC_API_BASE points at your PC LAN IP.'
    );
    return null;
  }
}

/** An empty IDLE ledger placeholder shown on a live call until a LEDGER frame arrives. */
export function idleLedger(): Ledger {
  return {
    state: 'IDLE',
    item: '—',
    quantity: 0,
    price: 0,
    currency: 'INR',
    confirmedA: false,
    confirmedB: false,
    updatedAt: Date.now(),
  };
}
