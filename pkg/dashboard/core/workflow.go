// Copyright 2021 Chaos Mesh Authors.
//
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
// http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.
//

package core

import (
	"cmp"
	"context"
	"encoding/json"
	"slices"
	"strings"
	"time"

	"github.com/pkg/errors"
	corev1 "k8s.io/api/core/v1"
	apierrors "k8s.io/apimachinery/pkg/api/errors"
	metav1 "k8s.io/apimachinery/pkg/apis/meta/v1"
	"k8s.io/apimachinery/pkg/types"
	"sigs.k8s.io/controller-runtime/pkg/client"

	"github.com/chaos-mesh/chaos-mesh/api/v1alpha1"
	wfcontrollers "github.com/chaos-mesh/chaos-mesh/pkg/workflow/controllers"
)

type WorkflowRepository interface {
	List(ctx context.Context) ([]WorkflowMeta, error)
	ListByNamespace(ctx context.Context, namespace string) ([]WorkflowMeta, error)
	Create(ctx context.Context, workflow v1alpha1.Workflow) (WorkflowDetail, error)
	Get(ctx context.Context, namespace, name string) (WorkflowDetail, error)
	Delete(ctx context.Context, namespace, name string) error
	Update(ctx context.Context, namespace, name string, workflow v1alpha1.Workflow) (WorkflowDetail, error)
}

type WorkflowStatus string

const (
	WorkflowRunning WorkflowStatus = "running"
	WorkflowSucceed WorkflowStatus = "finished"
	WorkflowFailed  WorkflowStatus = "failed"
	WorkflowUnknown WorkflowStatus = "unknown"
)

// WorkflowMeta defines the root structure of a workflow.
type WorkflowMeta struct {
	ID        uint      `gorm:"primaryKey" json:"id"`
	UID       string    `gorm:"index:workflow_uid" json:"uid"`
	Namespace string    `json:"namespace"`
	Name      string    `json:"name"`
	Entry     string    `json:"entry"` // the entry node name
	CreatedAt time.Time `json:"created_at"`
	// FinishTime represents the time when the workflow was deleted from Kubernetes.
	FinishTime *time.Time `json:"finish_time"`
	// EndTime represents the time when the workflow completed all steps.
	EndTime  string         `json:"end_time"`
	Status   WorkflowStatus `json:"status,omitempty"`
	Archived bool           `json:"-"`
}

type WorkflowDetail struct {
	WorkflowMeta `json:",inline"`
	Topology     Topology       `json:"topology"`
	KubeObject   KubeObjectDesc `json:"kube_object"`
}

// Topology describes the process of a workflow.
type Topology struct {
	Forbidden bool   `json:"forbidden,omitempty"`
	Nodes     []Node `json:"nodes"`
}

type NodeState string

const (
	NodeRunning NodeState = "Running"
	NodeSucceed NodeState = "Succeed"
	NodeFailed  NodeState = "Failed"
	NodeAborted NodeState = "Aborted"
)

// Node defines a single step of a workflow.
type Node struct {
	Name                string                 `json:"name"`
	Type                NodeType               `json:"type"`
	State               NodeState              `json:"state"`
	Reason              string                 `json:"reason,omitempty"`
	StartedAt           string                 `json:"started_at,omitempty"`
	Deadline            string                 `json:"deadline,omitempty"`
	ExitCode            *int                   `json:"exit_code,omitempty"`
	Serial              []NodeNameWithTemplate `json:"serial,omitempty"`
	Parallel            []NodeNameWithTemplate `json:"parallel,omitempty"`
	ConditionalBranches []ConditionalBranch    `json:"conditional_branches,omitempty"`
	Template            string                 `json:"template"`
	UID                 string                 `json:"uid"`
}

type NodeNameWithTemplate struct {
	Name     string `json:"name,omitempty"`
	Template string `json:"template,omitempty"`
}

type ConditionalBranch struct {
	NodeNameWithTemplate `json:",inline"`
	Expression           string `json:"expression,omitempty"`
	EvaluationResult     string `json:"evaluation_result,omitempty"`
}

// NodeType represents the type of a workflow node.
//
// There are several types that can be referred to as NodeType:
// ChaosNode, SerialNode, ParallelNode, SuspendNode, TaskNode, StatusCheckNode, ScheduleNode.
//
// Const definitions can be found below this type.
type NodeType string

const (
	// ChaosNode represents a node will perform a single Chaos Experiment.
	ChaosNode NodeType = "ChaosNode"

	// SerialNode represents a node that will perform continuous templates.
	SerialNode NodeType = "SerialNode"

	// ParallelNode represents a node that will perform parallel templates.
	ParallelNode NodeType = "ParallelNode"

	// SuspendNode represents a node that will perform wait operation.
	SuspendNode NodeType = "SuspendNode"

	// TaskNode represents a node that will perform user-defined task.
	TaskNode NodeType = "TaskNode"

	// StatusCheckNode represents a node that will perform a status check.
	StatusCheckNode NodeType = "StatusCheckNode"

	// ScheduleNode represents a node that will perform a scheduled chaos experiment.
	ScheduleNode NodeType = "ScheduleNode"
)

var nodeTypeTemplateTypeMapping = map[v1alpha1.TemplateType]NodeType{
	v1alpha1.TypeSerial:      SerialNode,
	v1alpha1.TypeParallel:    ParallelNode,
	v1alpha1.TypeSuspend:     SuspendNode,
	v1alpha1.TypeTask:        TaskNode,
	v1alpha1.TypeStatusCheck: StatusCheckNode,
	v1alpha1.TypeSchedule:    ScheduleNode,
}

type KubeWorkflowRepository struct {
	kubeclient client.Client
	uid        types.UID
}

func NewKubeWorkflowRepository(kubeclient client.Client) *KubeWorkflowRepository {
	return &KubeWorkflowRepository{kubeclient: kubeclient}
}

// NewKubeWorkflowRepositoryForUID scopes name-based operations to a workflow instance.
func NewKubeWorkflowRepositoryForUID(kubeclient client.Client, uid types.UID) *KubeWorkflowRepository {
	return &KubeWorkflowRepository{kubeclient: kubeclient, uid: uid}
}

func (it *KubeWorkflowRepository) getWorkflow(ctx context.Context, namespace, name string) (*v1alpha1.Workflow, error) {
	workflow := &v1alpha1.Workflow{}
	if err := it.kubeclient.Get(ctx, types.NamespacedName{Namespace: namespace, Name: name}, workflow); err != nil {
		return nil, err
	}
	if it.uid != "" && workflow.UID != it.uid {
		return nil, apierrors.NewNotFound(v1alpha1.SchemeGroupVersion.WithResource("workflows").GroupResource(), name)
	}
	return workflow, nil
}

func (it *KubeWorkflowRepository) Create(ctx context.Context, workflow v1alpha1.Workflow) (WorkflowDetail, error) {
	err := it.kubeclient.Create(ctx, &workflow)
	if err != nil {
		return WorkflowDetail{}, err
	}

	return it.Get(ctx, workflow.Namespace, workflow.Name)
}

func (it *KubeWorkflowRepository) Update(ctx context.Context, namespace, name string, workflow v1alpha1.Workflow) (WorkflowDetail, error) {
	current, err := it.getWorkflow(ctx, namespace, name)
	if err != nil {
		return WorkflowDetail{}, err
	}
	workflow.ResourceVersion = current.ResourceVersion
	workflow.UID = current.UID

	err = it.kubeclient.Update(ctx, &workflow)
	if err != nil {
		return WorkflowDetail{}, err
	}

	return it.Get(ctx, workflow.Namespace, workflow.Name)
}

func (it *KubeWorkflowRepository) ListByNamespace(ctx context.Context, namespace string) ([]WorkflowMeta, error) {
	workflowList := v1alpha1.WorkflowList{}

	err := it.kubeclient.List(ctx, &workflowList, &client.ListOptions{
		Namespace: namespace,
	})
	if err != nil {
		return nil, err
	}

	var result []WorkflowMeta
	for _, item := range workflowList.Items {
		result = append(result, convertWorkflow(item))
	}

	return result, nil
}

func (it *KubeWorkflowRepository) List(ctx context.Context) ([]WorkflowMeta, error) {
	return it.ListByNamespace(ctx, "")
}

func (it *KubeWorkflowRepository) Get(ctx context.Context, namespace, name string) (WorkflowDetail, error) {
	return it.detail(ctx, namespace, name, false)
}

// ReadDetail permits a workflow reader to view the definition without node access.
// Writes keep their existing read-back behavior.
func (it *KubeWorkflowRepository) ReadDetail(ctx context.Context, namespace, name string) (WorkflowDetail, error) {
	return it.detail(ctx, namespace, name, true)
}

func (it *KubeWorkflowRepository) detail(ctx context.Context, namespace, name string, optionalNodes bool) (WorkflowDetail, error) {
	kubeWorkflow, err := it.getWorkflow(ctx, namespace, name)
	if err != nil {
		return WorkflowDetail{}, err
	}

	workflowNodes := v1alpha1.WorkflowNodeList{}
	// labeling workflow nodes, see pkg/workflow/controllers/new_node.go
	selector, err := metav1.LabelSelectorAsSelector(&metav1.LabelSelector{
		MatchLabels: map[string]string{
			v1alpha1.LabelWorkflow: kubeWorkflow.Name,
		},
	})
	if err != nil {
		return WorkflowDetail{}, err
	}

	err = it.kubeclient.List(ctx, &workflowNodes, &client.ListOptions{
		Namespace:     namespace,
		LabelSelector: selector,
	})
	if optionalNodes && apierrors.IsForbidden(err) {
		detail, err := convertWorkflowDetail(*kubeWorkflow, nil)
		detail.Topology.Forbidden = true
		return detail, err
	}
	if err != nil {
		return WorkflowDetail{}, err
	}

	return convertWorkflowDetail(*kubeWorkflow, workflowNodes.Items)
}

func (it *KubeWorkflowRepository) Delete(ctx context.Context, namespace, name string) error {
	kubeWorkflow, err := it.getWorkflow(ctx, namespace, name)
	if err != nil {
		return err
	}

	if kubeWorkflow.UID != "" {
		return it.kubeclient.Delete(ctx, kubeWorkflow, client.Preconditions{UID: &kubeWorkflow.UID})
	}
	return it.kubeclient.Delete(ctx, kubeWorkflow)
}

func convertWorkflow(kubeWorkflow v1alpha1.Workflow) WorkflowMeta {
	result := WorkflowMeta{
		Namespace: kubeWorkflow.Namespace,
		Name:      kubeWorkflow.Name,
		Entry:     kubeWorkflow.Spec.Entry,
		Status:    GetWorkflowStatus(kubeWorkflow),
		UID:       string(kubeWorkflow.UID),
		CreatedAt: kubeWorkflow.CreationTimestamp.Time,
	}

	if kubeWorkflow.Status.StartTime != nil {
		result.CreatedAt = kubeWorkflow.Status.StartTime.Time
	}

	if kubeWorkflow.Status.EndTime != nil {
		result.EndTime = kubeWorkflow.Status.EndTime.Format(time.RFC3339)
	}

	if kubeWorkflow.GetDeletionTimestamp() != nil {
		result.FinishTime = &kubeWorkflow.GetDeletionTimestamp().Time
	}

	return result
}

// GetWorkflowStatus maps a workflow to the status shown in the dashboard.
func GetWorkflowStatus(workflow v1alpha1.Workflow) WorkflowStatus {
	if wfcontrollers.WorkflowConditionEqualsTo(workflow.Status, v1alpha1.WorkflowConditionAccomplished, corev1.ConditionTrue) {
		// The controller also marks aborted runs as accomplished.
		if wfcontrollers.WorkflowAborted(workflow) {
			return WorkflowFailed
		}
		return WorkflowSucceed
	}
	if wfcontrollers.WorkflowConditionEqualsTo(workflow.Status, v1alpha1.WorkflowConditionScheduled, corev1.ConditionTrue) {
		return WorkflowRunning
	}
	return WorkflowUnknown
}

type workflowNodeMeta struct {
	template  string
	createdAt time.Time
}

func convertWorkflowDetail(kubeWorkflow v1alpha1.Workflow, kubeNodes []v1alpha1.WorkflowNode) (WorkflowDetail, error) {
	nodes := make([]Node, 0)
	nodeMeta := make(map[string]workflowNodeMeta, len(kubeNodes))
	for _, item := range kubeNodes {
		nodeMeta[item.Name] = workflowNodeMeta{template: item.Spec.TemplateName, createdAt: item.CreationTimestamp.Time}
	}
	for _, item := range kubeNodes {
		node, err := convertWorkflowNode(item, nodeMeta)
		if err != nil {
			return WorkflowDetail{}, err
		}

		nodes = append(nodes, node)
	}

	result := WorkflowDetail{
		WorkflowMeta: convertWorkflow(kubeWorkflow),
		Topology: Topology{
			Nodes: nodes,
		},
		KubeObject: KubeObjectDesc{
			TypeMeta: kubeWorkflow.TypeMeta,
			Meta: KubeObjectMeta{
				Name:        kubeWorkflow.Name,
				Namespace:   kubeWorkflow.Namespace,
				Labels:      kubeWorkflow.Labels,
				Annotations: kubeWorkflow.Annotations,
			},
			Spec: kubeWorkflow.Spec,
		},
	}

	return result, nil
}

func convertWorkflowNode(node v1alpha1.WorkflowNode, nodeMeta map[string]workflowNodeMeta) (Node, error) {
	templateType, err := mappingTemplateType(node.Spec.Type)
	if err != nil {
		return Node{}, err
	}

	result := Node{
		Name:     node.Name,
		Type:     templateType,
		Template: node.Spec.TemplateName,
		UID:      string(node.UID),
	}
	result.State, result.Reason = workflowNodeOutcome(node.Status)
	if !node.Spec.StartTime.IsZero() {
		result.StartedAt = node.Spec.StartTime.Format(time.RFC3339)
	}
	if !node.Spec.Deadline.IsZero() {
		result.Deadline = node.Spec.Deadline.Format(time.RFC3339)
	}

	var children []string
	for _, child := range node.Status.FinishedChildren {
		children = append(children, child.Name)
	}
	for _, child := range node.Status.ActiveChildren {
		children = append(children, child.Name)
	}
	switch node.Spec.Type {
	case v1alpha1.TypeSerial:
		result.Serial = composeSerialTaskAndNodes(node.Spec.Children, children, nodeMeta)
	case v1alpha1.TypeParallel:
		result.Parallel = composeParallelTaskAndNodes(node.Spec.Children, groupChildNodes(children, nodeMeta))
	case v1alpha1.TypeTask:
		status := node.Status.ConditionalBranchesStatus
		result.ConditionalBranches = composeTaskConditionalBranches(node.Spec.ConditionalBranches, groupChildNodes(children, nodeMeta), status)
		if status != nil && len(status.Context) > 0 {
			// Task context also includes stdout. Only return the recorded exit code.
			var task struct {
				ExitCode *int `json:"exitCode"`
			}
			if json.Unmarshal([]byte(status.Context[0]), &task) == nil {
				result.ExitCode = task.ExitCode
			}
		}
	}

	return result, nil
}

func workflowNodeOutcome(status v1alpha1.WorkflowNodeStatus) (NodeState, string) {
	// A StatusCheck may be both accomplished and the cause of an abort.
	aborted := wfcontrollers.GetCondition(status, v1alpha1.ConditionAborted)
	if aborted != nil && aborted.Status == corev1.ConditionTrue {
		if aborted.Reason == v1alpha1.StatusCheckNotExceedSuccessThreshold {
			return NodeFailed, aborted.Reason
		}
		return NodeAborted, aborted.Reason
	}
	// Deadlines normally end a Suspend or chaos node. An omitted deadline fired after completion.
	deadline := wfcontrollers.GetCondition(status, v1alpha1.ConditionDeadlineExceed)
	if deadline != nil && deadline.Status == corev1.ConditionTrue && deadline.Reason != v1alpha1.NodeDeadlineOmitted {
		return NodeSucceed, deadline.Reason
	}
	done := wfcontrollers.GetCondition(status, v1alpha1.ConditionAccomplished)
	if done != nil && done.Status == corev1.ConditionTrue {
		return NodeSucceed, done.Reason
	}
	return NodeRunning, ""
}

func childTemplate(name string, nodeMeta map[string]workflowNodeMeta) string {
	if template := nodeMeta[name].template; template != "" {
		return template
	}
	// Older nodes may only identify their template through the generated name.
	if separator := strings.LastIndexByte(name, '-'); separator >= 0 {
		return name[:separator]
	}
	return ""
}

// Serial nodes must match in execution order up to the first missing child.
func composeSerialTaskAndNodes(children, nodes []string, nodeMeta map[string]workflowNodeMeta) []NodeNameWithTemplate {
	var result []NodeNameWithTemplate
	for i, template := range children {
		item := NodeNameWithTemplate{Template: template}
		if i < len(nodes) && (i == 0 || result[i-1].Name != "") && childTemplate(nodes[i], nodeMeta) == template {
			item.Name = nodes[i]
		}
		result = append(result, item)
	}
	return result
}

// Parallel and Task nodes may reference the same template multiple times.
type childNodesByTemplate map[string][]string

func groupChildNodes(nodes []string, nodeMeta map[string]workflowNodeMeta) childNodesByTemplate {
	grouped := make(childNodesByTemplate)
	for _, name := range nodes {
		template := childTemplate(name, nodeMeta)
		grouped[template] = append(grouped[template], name)
	}
	// Finished children precede active ones in the status. Keep repeated
	// instances in creation order, breaking same-second ties by name.
	for _, matches := range grouped {
		slices.SortFunc(matches, func(a, b string) int {
			return cmp.Or(nodeMeta[a].createdAt.Compare(nodeMeta[b].createdAt), strings.Compare(a, b))
		})
	}
	return grouped
}

func (nodes childNodesByTemplate) take(template string) string {
	matches := nodes[template]
	if len(matches) == 0 {
		return ""
	}
	nodes[template] = matches[1:]
	return matches[0]
}

func composeParallelTaskAndNodes(children []string, nodes childNodesByTemplate) []NodeNameWithTemplate {
	var result []NodeNameWithTemplate
	for _, template := range children {
		result = append(result, NodeNameWithTemplate{Name: nodes.take(template), Template: template})
	}
	return result
}

func composeTaskConditionalBranches(branches []v1alpha1.ConditionalBranch, nodes childNodesByTemplate, status *v1alpha1.ConditionalBranchesStatus) []ConditionalBranch {
	var result []ConditionalBranch
	for i, item := range branches {
		branch := ConditionalBranch{Template: item.Target, Expression: item.Expression}
		// The controller evaluates branches in declaration order, including repeated targets.
		if status != nil && i < len(status.Branches) && status.Branches[i].Target == item.Target {
			branch.EvaluationResult = string(status.Branches[i].EvaluationResult)
		}
		if branch.EvaluationResult == "" || branch.EvaluationResult == string(corev1.ConditionTrue) {
			branch.Name = nodes.take(item.Target)
		}
		result = append(result, branch)
	}
	return result
}

func mappingTemplateType(templateType v1alpha1.TemplateType) (NodeType, error) {
	if target, ok := nodeTypeTemplateTypeMapping[templateType]; ok {
		return target, nil
	}
	if v1alpha1.IsChaosTemplateType(templateType) {
		return ChaosNode, nil
	}
	return "", errors.Errorf("cannot resolve node template type %q", templateType)
}

// The WorkflowStore of workflow is not so similar with others store.
type WorkflowStore interface {
	List(ctx context.Context, namespace, name string, archived bool) ([]*WorkflowEntity, error)
	ListMeta(ctx context.Context, namespace, name string, archived bool) ([]*WorkflowMeta, error)
	FindByID(ctx context.Context, ID uint) (*WorkflowEntity, error)
	FindByUID(ctx context.Context, UID string) (*WorkflowEntity, error)
	FindMetaByUID(ctx context.Context, UID string) (*WorkflowMeta, error)
	Save(ctx context.Context, entity *WorkflowEntity) error
	DeleteByUID(ctx context.Context, UID string) error
	DeleteByUIDs(ctx context.Context, UIDs []string) error
	DeleteByFinishTime(ctx context.Context, ttl time.Duration) error
	MarkAsArchived(ctx context.Context, namespace, name string) error
	MarkAsArchivedWithUID(ctx context.Context, UID string) error
}

// WorkflowEntity is the gorm entity, refers to a row of data
type WorkflowEntity struct {
	WorkflowMeta
	Workflow string `gorm:"type:text;size:32768"`
}

func WorkflowCR2WorkflowEntity(workflow *v1alpha1.Workflow) (*WorkflowEntity, error) {
	if workflow == nil {
		return nil, nil

	}
	jsonContent, err := json.Marshal(workflow)
	if err != nil {
		return nil, err
	}

	return &WorkflowEntity{
		WorkflowMeta: convertWorkflow(*workflow),
		Workflow:     string(jsonContent),
	}, nil

}

func WorkflowEntity2WorkflowCR(entity *WorkflowEntity) (*v1alpha1.Workflow, error) {
	if entity == nil {
		return nil, nil
	}
	result := v1alpha1.Workflow{}
	err := json.Unmarshal([]byte(entity.Workflow), &result)
	if err != nil {
		return nil, err
	}
	return &result, nil
}

func WorkflowEntity2WorkflowDetail(entity *WorkflowEntity) (*WorkflowDetail, error) {
	if entity == nil {
		return nil, nil
	}
	workflowCustomResource, err := WorkflowEntity2WorkflowCR(entity)
	if err != nil {
		return nil, err
	}
	return &WorkflowDetail{
		WorkflowMeta: entity.WorkflowMeta,
		KubeObject: KubeObjectDesc{
			TypeMeta: workflowCustomResource.TypeMeta,
			Meta: KubeObjectMeta{
				Name:        workflowCustomResource.Name,
				Namespace:   workflowCustomResource.Namespace,
				Labels:      workflowCustomResource.Labels,
				Annotations: workflowCustomResource.Annotations,
			},
			Spec: workflowCustomResource.Spec,
		},
	}, nil
}
