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
 */
import { Button, Dropdown, IconButton, ListItemDecorator, Menu, MenuButton, MenuItem, Stack } from '@mui/joy'
import {
  ArrowDownIcon,
  ArrowUpIcon,
  CopyIcon,
  EllipsisVerticalIcon,
  PencilIcon,
  PlusIcon,
  Trash2Icon,
  WorkflowIcon,
} from 'lucide-react'
import { useId } from 'react'
import { useIntl } from 'react-intl'

import i18n, { T } from '@/components/T'

export interface NodeControlProps {
  inDrawer?: boolean
  disabled?: boolean
  onEdit: () => void
  onAppend: () => void
  onParallel?: () => void
  onCopy: () => void
  onDelete: () => void
  onAddChild?: () => void
  onEarlier?: () => void
  onLater?: () => void
}

export default function NodeControl({
  inDrawer,
  disabled,
  onEdit,
  onAppend,
  onParallel,
  onDelete,
  onCopy,
  onAddChild,
  onEarlier,
  onLater,
}: NodeControlProps) {
  const menuButtonId = useId()
  const intl = useIntl()
  return (
    <Stack
      className="nodrag"
      direction="row"
      sx={{ alignItems: 'center', justifyContent: 'space-between' }}
      onClick={(e) => e.stopPropagation()}
    >
      {onAddChild &&
        (inDrawer ? (
          <Button size="sm" variant="soft" disabled={disabled} startDecorator={<PlusIcon />} onClick={onAddChild}>
            <T id="newWorkflow.addChild" />
          </Button>
        ) : (
          <IconButton
            size="sm"
            variant="plain"
            color="primary"
            sx={{ '--IconButton-size': '26px', '@media (pointer: coarse)': { '--IconButton-size': '32px' } }}
            onClick={onAddChild}
            aria-label={i18n('newWorkflow.addChild', intl)}
            title={i18n('newWorkflow.addChild', intl)}
          >
            <PlusIcon size={18} />
          </IconButton>
        ))}
      <Dropdown>
        <MenuButton
          disabled={disabled}
          slots={{ root: IconButton }}
          className="nodrag"
          slotProps={{
            root: {
              size: 'sm',
              variant: 'plain',
              id: menuButtonId,
              'aria-label': i18n('common.moreOptions', intl),
              onClick: (e: React.MouseEvent<HTMLButtonElement>) => e.stopPropagation(),
              sx: {
                '--IconButton-size': '24px',
                '@media (pointer: coarse)': { '--IconButton-size': '32px' },
                '& svg': { fontSize: 16 },
                '&[aria-expanded="true"]': { bgcolor: 'neutral.plainHoverBg' },
              },
            },
          }}
        >
          <EllipsisVerticalIcon />
        </MenuButton>
        <Menu
          disablePortal={inDrawer}
          size="sm"
          placement="bottom-end"
          aria-labelledby={menuButtonId}
          onClick={(e) => e.stopPropagation()}
          sx={{
            borderRadius: 'md',
            minWidth: 112,
            '--ListItemDecorator-size': '24px',
            '& .MuiListItemDecorator-root svg': { fontSize: 16 },
          }}
        >
          {!inDrawer && (
            <MenuItem onClick={onEdit}>
              <ListItemDecorator>
                <PencilIcon />
              </ListItemDecorator>
              <T id="newWorkflow.node.edit" />
            </MenuItem>
          )}
          <MenuItem onClick={onAppend}>
            <ListItemDecorator>
              <PlusIcon />
            </ListItemDecorator>
            <T id="newWorkflow.append" />
          </MenuItem>
          {onParallel && (
            <MenuItem onClick={onParallel}>
              <ListItemDecorator>
                <WorkflowIcon />
              </ListItemDecorator>
              <T id="newWorkflow.addParallel" />
            </MenuItem>
          )}
          {(onEarlier || onLater) && (
            <>
              <MenuItem disabled={!onEarlier} onClick={onEarlier}>
                <ListItemDecorator>
                  <ArrowUpIcon />
                </ListItemDecorator>
                <T id="newWorkflow.node.earlier" />
              </MenuItem>
              <MenuItem disabled={!onLater} onClick={onLater}>
                <ListItemDecorator>
                  <ArrowDownIcon />
                </ListItemDecorator>
                <T id="newWorkflow.node.later" />
              </MenuItem>
            </>
          )}
          <MenuItem onClick={onCopy}>
            <ListItemDecorator>
              <CopyIcon />
            </ListItemDecorator>
            <T id="common.copy" />
          </MenuItem>
          <MenuItem color="danger" onClick={onDelete}>
            <ListItemDecorator>
              <Trash2Icon />
            </ListItemDecorator>
            <T id="common.delete" />
          </MenuItem>
        </Menu>
      </Dropdown>
    </Stack>
  )
}
