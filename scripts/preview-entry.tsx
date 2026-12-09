import React from 'react'
import {createRoot} from 'react-dom/client'
import Store from '../app/store'
import {previewBoot} from '../lib/client'
createRoot(document.getElementById('app')!).render(<Store boot={previewBoot} initialPath={location.hash.slice(1)||'/'}/>)
