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
import ArrowDropDownIcon from '@mui/icons-material/ArrowDropDown'
import ArrowDropUpIcon from '@mui/icons-material/ArrowDropUp'
import { Box, Button, Stack } from '@mui/joy'
import { useState } from 'react'

import { T } from '@/components/T'

interface MoreOptionsProps {
  isOpen?: boolean
  lazyMount?: boolean
  beforeOpen?: () => void
  afterClose?: () => void
  title?: string | React.JSX.Element
}

const MoreOptions: ReactFCWithChildren<MoreOptionsProps> = ({
  isOpen = false,
  lazyMount = false,
  beforeOpen,
  afterClose,
  title,
  children,
}) => {
  const [open, _setOpen] = useState(isOpen)
  const [hasOpened, setHasOpened] = useState(isOpen)

  const setOpen = () => {
    if (open) {
      _setOpen(false)
      typeof afterClose === 'function' && afterClose()
    } else {
      typeof beforeOpen === 'function' && beforeOpen()
      setHasOpened(true)
      _setOpen(true)
    }
  }

  return (
    <Stack spacing={1.5}>
      <Box
        sx={{
          textAlign: 'right',
        }}
      >
        <Button
          color="primary"
          variant="plain"
          startDecorator={open ? <ArrowDropUpIcon /> : <ArrowDropDownIcon />}
          onClick={setOpen}
        >
          {title ? title : <T id="common.moreOptions" />}
        </Button>
      </Box>
      <Stack spacing={1.5} sx={{ display: open ? 'flex' : 'none' }}>
        {(!lazyMount || hasOpened) && children}
      </Stack>
    </Stack>
  )
}

export default MoreOptions
