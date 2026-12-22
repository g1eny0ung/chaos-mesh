/*
 * Copyright 2026 Chaos Mesh Authors.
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
import { Box, Button, Typography } from '@mui/joy'
import { Link } from 'react-router'

import NotFound from '@/components/NotFound'
import { T } from '@/components/T'

import pageNotFoundIllustration from '@/images/assets/chaos-mesh-page-not-found.png'

export default function PageNotFound() {
  return (
    <NotFound sx={{ height: 'auto', minHeight: '100%', gap: 2, textAlign: 'center' }}>
      <Box
        component="img"
        src={pageNotFoundIllustration}
        alt=""
        width={1536}
        height={1024}
        sx={{ width: 450, maxWidth: '100%', height: 'auto' }}
      />
      <Typography component="h1" level="body-md" sx={{ fontWeight: 'normal' }}>
        <T id="pageNotFound.title" />
      </Typography>
      <Button component={Link} to="/dashboard" size="sm">
        <T id="pageNotFound.backToDashboard" />
      </Button>
    </NotFound>
  )
}
