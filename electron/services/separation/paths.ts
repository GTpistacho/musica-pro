import { app } from 'electron'
import { join } from 'node:path'

export const separationDir = () => join(app.getPath('userData'), 'separation')
export const toolDir = () => join(separationDir(), 'tool')
export const modelDir = () => join(separationDir(), 'model')
export const stemsDir = () => join(app.getPath('userData'), 'stems')
