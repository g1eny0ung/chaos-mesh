/*
 * Copyright 2022 Chaos Mesh Authors.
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
import { Alert, Box, Button, Drawer, ModalClose, Stack, Typography } from '@mui/joy'
import { ReactFlowProvider } from '@xyflow/react'
import { ArrowRightIcon, PlusIcon } from 'lucide-react'
import { useCallback, useState } from 'react'
import { DndProvider } from 'react-dnd'
import { HTML5Backend } from 'react-dnd-html5-backend'
import { useIntl } from 'react-intl'

import AutoForm, { type AutoFormProps } from '@/components/AutoForm'
import ConfirmDialog from '@/components/ConfirmDialog'
import { SpecFields } from '@/components/FormField'
import { PageTitle } from '@/components/PageHeader'
import PanelCard from '@/components/PanelCard'
import i18n, { T } from '@/components/T'
import YAML from '@/components/YAML'

import NodePalette from './Elements/NodePalette'
import NodeControl, { type NodeControlProps } from './NodeControl'
import StepPath from './StepPath'
import SubmitWorkflow from './SubmitWorkflow'
import Whiteboard from './Whiteboard'
import { useWorkflowHistory } from './useWorkflowHistory'
import { type WorkflowDocument, flowToWorkflow } from './utils/convert'
import { type Insertion, type NodeEditor, copyNode, moveStep, removeElements, saveNode } from './utils/graph'
import { type WorkflowStep, isGroup, stepPath, useWorkflowLayout } from './utils/layout'

const narrow = '@container editor (max-width: 46rem)'
const stackedHeader = '@container editor (max-width: 33rem)'

export default function NewWorkflow() {
  return (
    <DndProvider backend={HTML5Backend}>
      <ReactFlowProvider>
        <SpecFields>
          <Editor />
        </SpecFields>
      </ReactFlowProvider>
    </DndProvider>
  )
}

function Editor() {
  const intl = useIntl()
  const { setAlert } = useComponentActions()
  const history = useWorkflowHistory()
  const { graph, commit, updateDraft } = history
  const [preview, setPreview] = useState<WorkflowDocument>()
  const [editor, setEditor] = useState<NodeEditor & { path?: WorkflowStep[] }>()
  const [palette, setPalette] = useState<{ insert?: Insertion }>()
  const [deletion, setDeletion] = useState<{ nodes: WorkflowStep[]; edges: { id: string }[] }>()
  const layout = useWorkflowLayout(graph.nodes, graph.edges)
  const path = editor?.path
  const node = editor?.id ? layout.byId.get(editor.id) : undefined
  const references = node ? graph.nodes.filter((item) => item.name === node.name).length : 0
  const insert = palette?.insert
  const parent = insert && 'parentId' in insert ? layout.byId.get(insert.parentId) : undefined
  const addFromPalette = useCallback(
    (kind: string, act?: string) => {
      setEditor({ kind, act, insert })
      setPalette(undefined)
    },
    [insert],
  )

  const openPalette = useCallback((insert: Insertion) => {
    setEditor(undefined)
    setPalette({ insert })
  }, [])

  const selectStep = useCallback(
    (step: WorkflowStep, path = stepPath(step, layout.byId)) => {
      const { templateType: kind, action } = graph.templates[step.name]
      setEditor({ id: step.id, kind, act: action, path })
    },
    [graph.templates, layout.byId],
  )

  const actions = useCallback(
    (step: WorkflowStep): NodeControlProps => {
      const { id, kind } = step
      const { siblings, index } = layout.order.get(id)!
      const move = (to: number) => {
        setEditor(undefined)
        commit(moveStep(graph, siblings, index, to), false)
      }
      return {
        onEdit: () => selectStep(step),
        onCopy: () => {
          setEditor(undefined)
          commit(copyNode(graph, step))
        },
        onDelete: () => setDeletion({ nodes: [step], edges: [] }),
        onEarlier: index > 0 ? () => move(index - 1) : undefined,
        onLater: index < siblings.length - 1 ? () => move(index + 1) : undefined,
        onAddChild: isGroup(kind) ? () => openPalette({ parentId: id }) : undefined,
        onAppend: () => openPalette({ after: id }),
        onParallel: kind === 'Parallel' ? undefined : () => openPalette({ parallel: id }),
      }
    },
    [commit, graph, layout.order, openPalette, selectStep],
  )

  const onSave: AutoFormProps['onSubmit'] = (values, setError) => {
    if (!editor) return
    const name = values.name.trim()
    if (name !== node?.name && Object.hasOwn(graph.templates, name)) {
      setError('name', { message: intl.formatMessage({ id: 'yamlImport.duplicateTemplate' }, { name }) })
      return
    }
    commit(
      saveNode(graph, { ...values, name }, node, editor.insert),
      !editor.id && !(editor.insert && 'position' in editor.insert),
    )
    setEditor(undefined)
  }

  const handleImportWorkflow = async (source: string, signal: AbortSignal) => {
    const { workflowToFlow } = await import('./utils/import')
    if (!signal.aborted) commit(workflowToFlow(source))
  }

  const onFinishWorkflow = () => {
    const result = flowToWorkflow(graph)
    if ('error' in result) {
      setAlert({
        type: 'error',
        message: <T id={`newWorkflow.exportError.${result.error}`} values={{ names: result.names }} />,
      })
      return
    }
    setPreview(result)
  }

  return (
    <Stack spacing={1.5} sx={{ height: '100%', minWidth: 0, container: 'editor / inline-size' }}>
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 1,
          [stackedHeader]: { alignItems: 'start', flexDirection: 'column' },
        }}
      >
        <Box>
          <PageTitle>
            <T id="newWorkflow.title" />
          </PageTitle>
          <Typography level="body-sm" sx={{ [narrow]: { display: 'none' } }}>
            <T id="newWorkflow.description" />
          </Typography>
        </Box>
        <Stack
          direction="row"
          spacing={1}
          sx={{
            [stackedHeader]: { width: '100%', '& button': { flex: 1 } },
            '@container editor (max-width: 21rem)': { '& button': { px: 0.5 }, '& svg': { display: 'none' } },
          }}
        >
          <YAML callback={handleImportWorkflow}>
            <T id="newWorkflow.import" />
          </YAML>
          <Button size="sm" disabled={!graph.nodes.length} onClick={onFinishWorkflow} endDecorator={<ArrowRightIcon />}>
            <T id="newWorkflow.submit" />
          </Button>
        </Stack>
      </Box>
      <PanelCard
        sx={{ display: 'flex', flexDirection: 'row', flex: 1, minHeight: 0, p: 0, gap: 0, overflow: 'hidden' }}
      >
        <Box
          component="aside"
          aria-label={i18n('newWorkflow.elements', intl)}
          sx={{
            width: '19.5rem',
            flexShrink: 0,
            p: 2,
            borderRight: '1px solid',
            borderColor: 'divider',
            [narrow]: { display: 'none' },
          }}
        >
          <NodePalette onElementClick={addFromPalette} />
        </Box>
        <Box
          component="section"
          aria-label={i18n('newWorkflow.board', intl)}
          sx={{
            display: 'flex',
            flexDirection: 'column',
            flex: 1,
            minWidth: 0,
            container: 'board / size',
            bgcolor: 'background.surface',
          }}
        >
          <Whiteboard
            history={history}
            layout={layout}
            blocked={Boolean(editor || preview || palette || deletion)}
            onEdit={setEditor}
            selectStep={selectStep}
            onAdd={openPalette}
            actions={actions}
            onDelete={setDeletion}
            addButton={
              <Button
                size="sm"
                color="primary"
                variant="soft"
                startDecorator={<PlusIcon />}
                sx={{ display: 'none', [narrow]: { display: 'inline-flex' } }}
                onClick={() => setPalette({})}
              >
                <T id="newWorkflow.addNode" />
              </Button>
            }
          />
        </Box>
      </PanelCard>
      <Drawer
        open={!!palette}
        onClose={() => setPalette(undefined)}
        sx={{ '--Drawer-horizontalSize': 'min(100vw, 22rem)' }}
        slotProps={{ content: { 'aria-label': i18n('newWorkflow.elements', intl), sx: { p: 2, gap: 2 } } }}
      >
        <ModalClose aria-label={i18n('common.close', intl)} />
        <Typography level="title-lg" component="h2" sx={{ pr: 4, overflowWrap: 'anywhere' }}>
          {parent ? (
            <T id="newWorkflow.addToGroup" values={{ name: parent.name }} />
          ) : (
            <T
              id={
                insert && 'parallel' in insert
                  ? 'newWorkflow.addParallel'
                  : insert
                    ? 'newWorkflow.insert'
                    : 'newWorkflow.elements'
              }
            />
          )}
        </Typography>
        {palette && <NodePalette onElementClick={addFromPalette} />}
      </Drawer>
      <Drawer
        anchor="right"
        open={!!editor}
        onClose={() => setEditor(undefined)}
        sx={{
          '--Drawer-horizontalSize':
            editor && ['Serial', 'Parallel', 'Suspend'].includes(editor.kind) ? 'min(100vw,28rem)' : 'min(100vw,44rem)',
        }}
        slotProps={{
          content: {
            'aria-label': i18n('newWorkflow.node.settings', intl),
            sx: { overflow: 'hidden' },
          },
        }}
      >
        <ModalClose aria-label={i18n('common.close', intl)} />
        {editor && (
          <AutoForm
            key={editor.id}
            kind={editor.kind}
            act={editor.act}
            onCancel={() => setEditor(undefined)}
            initialValues={node ? graph.templates[node.name] : undefined}
            onSubmit={onSave}
          >
            {(dirty) => (
              <>
                {node && path && (
                  <>
                    <StepPath
                      path={path}
                      active={node.id}
                      disabled={dirty}
                      onSelect={(step) => selectStep(step, path)}
                    />
                    {isGroup(node.kind) && <NodeControl {...actions(node)} inDrawer disabled={dirty} />}
                  </>
                )}
                {node && references > 1 && (
                  <Alert color="warning" size="sm">
                    <T
                      id={isGroup(node.kind) ? 'newWorkflow.sharedGroup' : 'newWorkflow.sharedTemplate'}
                      values={{ count: references }}
                    />
                  </Alert>
                )}
              </>
            )}
          </AutoForm>
        )}
      </Drawer>
      {deletion && (
        <ConfirmDialog
          open
          title={
            deletion.nodes.length === 1 ? (
              <T
                id={isGroup(deletion.nodes[0].kind) ? 'newWorkflow.node.deleteGroup' : 'newWorkflow.node.delete'}
                values={{ name: deletion.nodes[0].name }}
              />
            ) : deletion.nodes.length ? (
              <T id="newWorkflow.node.deleteNodes" values={{ count: deletion.nodes.length }} />
            ) : (
              <T id="newWorkflow.node.deleteEdge" values={{ count: deletion.edges.length }} />
            )
          }
          description={<T id="newWorkflow.deleteHint" />}
          danger
          onConfirm={() => {
            setEditor(undefined)
            commit(removeElements(graph, deletion))
          }}
          onClose={() => setDeletion(undefined)}
        />
      )}
      {preview && (
        <SubmitWorkflow
          workflow={preview}
          draft={graph.draft}
          onClose={(draft) => {
            updateDraft(draft)
            setPreview(undefined)
          }}
        />
      )}
    </Stack>
  )
}
