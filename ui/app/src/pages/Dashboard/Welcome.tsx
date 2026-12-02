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
import CloseIcon from '@mui/icons-material/Close'
import { Box, Button, IconButton, Typography } from '@mui/joy'
import { useIntl } from 'react-intl'

import PanelCard from '@/components/PanelCard'

import welcomeIllustration from '@/images/assets/chaos-mesh-welcome.png'

const Welcome = ({ onStartTour, onDismiss }: { onStartTour: () => void; onDismiss: () => void }) => {
  const intl = useIntl()

  return (
    <PanelCard
      variant="outlined"
      sx={{
        width: '100%',
        overflow: 'clip',
        display: 'grid',
        alignItems: 'center',
        gap: 2,
        px: { xs: 2, lg: 3 },
        py: { xs: 2, md: 0 },
        gridTemplateColumns: {
          xs: 'minmax(0, 1fr) auto',
          md: 'repeat(2, minmax(0, 1fr)) auto',
          lg: 'minmax(0, 1fr) minmax(0, 2.2fr)',
        },
        gridTemplateAreas: {
          xs: '"intro close"',
          md: '"intro art close"',
          lg: '"intro art"',
        },
      }}
    >
      <Box sx={{ gridArea: 'intro', py: { md: 2 } }}>
        <Typography level="h4" component="h1" sx={{ fontWeight: 'xl' }}>
          {intl.formatMessage({ id: 'dashboard.tutorial.welcome' })}
        </Typography>
        <Typography color="neutral" sx={{ mt: 0.5 }}>
          {intl.formatMessage({ id: 'dashboard.tutorial.desc' })}
        </Typography>
        <Button size="sm" onClick={onStartTour} sx={{ mt: 2 }}>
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
          gridArea: 'art',
          display: { xs: 'none', md: 'block' },
          justifySelf: { md: 'center', lg: 'end' },
          alignSelf: 'stretch',
          width: { md: '100%', lg: 'calc(100% + 2.5rem)' },
          maxWidth: { md: 320, lg: 620 },
          marginInlineEnd: { lg: '-2.5rem' },
          height: 'auto',
          objectFit: 'cover',
          objectPosition: 'left center',
        }}
      />
      <IconButton
        variant="outlined"
        size="sm"
        aria-label={intl.formatMessage({ id: 'common.close' })}
        onClick={onDismiss}
        sx={{
          gridArea: { xs: 'close', lg: 'auto' },
          alignSelf: 'start',
          mt: { md: 2, lg: 0 },
          position: { lg: 'absolute' },
          top: { lg: 16 },
          insetInlineEnd: { lg: 24 },
        }}
      >
        <CloseIcon sx={{ fontSize: 16 }} />
      </IconButton>
    </PanelCard>
  )
}

export default Welcome
