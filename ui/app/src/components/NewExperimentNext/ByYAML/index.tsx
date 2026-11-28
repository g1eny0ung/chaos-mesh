/*
 * Copyright 2021 Chaos Mesh Authors.
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 * http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 *
 */
import { useComponentActions } from '@/zustand/component'
import PublishIcon from '@mui/icons-material/Publish'
import { Box, Button, Stack, Typography } from '@mui/joy'
import { lazy, useState } from 'react'
import { useIntl } from 'react-intl'

import i18n from '@/components/T'
import YAML from '@/components/YAML'

import { loadYaml } from '@/lib/yaml'

const YAMLEditor = lazy(() => import('@/components/YAMLEditor'))

interface ByYAMLProps {
  callback?: (data: any) => void
}

const ByYAML: ReactFCWithChildren<ByYAMLProps> = ({ callback }) => {
  const intl = useIntl()

  const { setAlert } = useComponentActions()

  const [data, setData] = useState('')

  const handleSubmit = () => {
    try {
      callback?.(loadYaml(data))
    } catch (error) {
      if (!(error instanceof Error)) throw error

      setAlert({ type: 'error', message: error.message })
      return
    }

    setAlert({
      type: 'success',
      message: i18n('confirm.success.load', intl),
    })
  }

  return (
    <Stack spacing={3}>
      <Typography level="body-sm" color="neutral">
        {i18n('newE.createFromYAMLDescription')}
      </Typography>
      <Box sx={{ height: { xs: 320, md: 400 } }}>
        <YAMLEditor data={data} onChange={setData} />
      </Box>
      <Stack direction="row" spacing={1.5} sx={{ justifyContent: 'flex-end' }}>
        <YAML callback={setData} />
        <Button
          variant="solid"
          color="primary"
          startDecorator={<PublishIcon />}
          size="sm"
          disabled={!data.trim()}
          onClick={handleSubmit}
        >
          {i18n('common.submit')}
        </Button>
      </Stack>
    </Stack>
  )
}

export default ByYAML
