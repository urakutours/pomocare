import { InAppReview } from '@capacitor-community/in-app-review';
import { STORAGE_KEYS } from '@/config/constants';
import { isNative } from './platform';

/** レビュー導線を出すまでに完了してもらうセッション数 */
const SESSIONS_BEFORE_PROMPT = 5;

/**
 * しきい値到達後、あと何セッション分まで再試行を続けるか。
 * Play 以外から入れた（サイドロードした）端末では requestReview が常に失敗するため、
 * 上限が無いとセッションのたびに永久に呼び続けることになる。
 */
const RETRY_SESSIONS_AFTER_PROMPT = 5;

interface ReviewPromptState {
  /** 完了したセッション数（しきい値到達までのカウント） */
  completed: number;
  /** 一度でもレビュー導線を要求できたか */
  asked: boolean;
}

function readState(): ReviewPromptState {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.reviewPrompt);
    if (!raw) return { completed: 0, asked: false };
    const parsed = JSON.parse(raw) as Partial<ReviewPromptState>;
    return { completed: parsed.completed ?? 0, asked: parsed.asked === true };
  } catch {
    return { completed: 0, asked: false };
  }
}

function writeState(state: ReviewPromptState): void {
  try {
    localStorage.setItem(STORAGE_KEYS.reviewPrompt, JSON.stringify(state));
  } catch {
    // localStorage が使えない環境では回数を持ち越さない（催促しない側へ倒す）
  }
}

/**
 * セッション完了ごとに呼ぶ。ネイティブアプリで一定回数に達したときだけ
 * Play のレビュー導線を 1 度要求する。
 *
 * Web / PWA では Play のレビュー API 自体が無いので何もしない。
 * Play 側にも表示クォータがあり、要求しても実際にダイアログが出るとは限らない
 * （出たかどうかは API から判別できない仕様）。成功した時点で asked を立て、
 * 例外時のみ次回に持ち越す（ただし RETRY_SESSIONS_AFTER_PROMPT まで）。
 */
export async function maybeRequestReview(): Promise<void> {
  if (!isNative()) return;

  const state = readState();
  if (state.asked) return;

  const completed = state.completed + 1;
  if (completed < SESSIONS_BEFORE_PROMPT) {
    writeState({ completed, asked: false });
    return;
  }
  if (completed > SESSIONS_BEFORE_PROMPT + RETRY_SESSIONS_AFTER_PROMPT) {
    // 試行上限。以降は要求しない
    return;
  }

  try {
    await InAppReview.requestReview();
    writeState({ completed, asked: true });
  } catch {
    // レビュー導線は補助機能。失敗してもタイマーの動作には影響させない
    writeState({ completed, asked: false });
  }
}
