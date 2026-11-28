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
import { Box } from '@mui/joy'
import type { BoxProps } from '@mui/joy'

import notFoundIllustration from '@/images/assets/chaos-mesh-not-found.png'

interface NotFoundProps extends BoxProps {
  illustrated?: boolean
}

const NotFound: ReactFCWithChildren<NotFoundProps> = ({ illustrated = false, children, ...rest }) => {
  return (
    <Box
      {...rest}
      sx={[
        {
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          ...(illustrated ? { flexGrow: 1, gap: 2, p: 2, textAlign: 'center' } : { height: '100%' }),
        },
        ...(Array.isArray(rest.sx) ? rest.sx : [rest.sx]),
      ]}
    >
      {illustrated && (
        <Box
          component="img"
          width={1536}
          height={1024}
          src={notFoundIllustration}
          alt=""
          sx={{ width: 320, maxWidth: '100%', height: 'auto' }}
        />
      )}
      {children}
    </Box>
  )
}

export default NotFound
