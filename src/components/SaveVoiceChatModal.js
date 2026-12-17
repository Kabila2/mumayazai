// src/components/SaveVoiceChatModal.js - Save Voice Chat Dialog
// The same dialog as SaveChatModal, saving into the voice conversation store.

import React from 'react';
import SaveChatModal from './SaveChatModal';
import { saveVoiceChat, getAllVoiceTags } from '../utils/savedVoiceChatsUtils';

const SaveVoiceChatModal = (props) => (
  <SaveChatModal
    {...props}
    kind="voice"
    saveFn={saveVoiceChat}
    getTagsFn={getAllVoiceTags}
  />
);

export default SaveVoiceChatModal;
