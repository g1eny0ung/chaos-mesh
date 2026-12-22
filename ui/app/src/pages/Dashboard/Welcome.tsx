/*
 * Copyright 2025 Chaos Mesh Authors.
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
import { Box, Button, IconButton, Typography } from '@mui/joy'
import { XIcon } from 'lucide-react'
import { useIntl } from 'react-intl'

import PanelCard from '@/components/PanelCard'

import welcomeIllustration from '@/images/assets/chaos-mesh-welcome.png'

import useDashboardTour from './useDashboardTour'

export default function Welcome({ onDismiss }: { onDismiss: () => void }) {
  const intl = useIntl()
  const startTour = useDashboardTour()

  return (
    <PanelCard
      variant="outlined"
      sx={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 2,
        px: { xs: 2, lg: 3 },
        py: 2,
        minHeight: { md: '10rem' },
      }}
    >
      <Box sx={{ maxWidth: { md: '52%' } }}>
        <Typography level="h4" component="h1" sx={{ fontWeight: 'xl' }}>
          {intl.formatMessage({ id: 'dashboard.tutorial.welcome' })}
        </Typography>
        <Typography color="neutral" sx={{ mt: 0.5, textWrap: 'balance' }}>
          {intl.formatMessage({ id: 'dashboard.tutorial.desc' })}
        </Typography>
        <Button size="sm" onClick={startTour} sx={{ mt: 2 }}>
          {intl.formatMessage({ id: 'dashboard.tutorial.open' })}
        </Button>
      </Box>
      <Box
        component="img"
        src={welcomeIllustration}
        alt=""
        width={1672}
        height={941}
        sx={{
          display: { xs: 'none', md: 'block' },
          position: 'absolute',
          top: '50%',
          left: '75%',
          transform: 'translate(-50%, -55%)',
          width: 'min(46%, 25rem)',
          height: 'auto',
          maskImage: 'linear-gradient(transparent, black 15%, black 95%, transparent)',
          pointerEvents: 'none',
        }}
      />
      <IconButton
        variant="outlined"
        size="sm"
        aria-label={intl.formatMessage({ id: 'common.close' })}
        onClick={onDismiss}
        sx={{ alignSelf: 'flex-start' }}
      >
        <XIcon size={16} />
      </IconButton>
    </PanelCard>
  )
}
