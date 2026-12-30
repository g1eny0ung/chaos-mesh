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

package docker

import (
	"context"
	"fmt"
	"testing"

	. "github.com/onsi/ginkgo/v2"
	. "github.com/onsi/gomega"
	"github.com/pkg/errors"

	"github.com/chaos-mesh/chaos-mesh/pkg/chaosdaemon/crclients/test"
	"github.com/chaos-mesh/chaos-mesh/pkg/mock"
)

func TestDockerClient(t *testing.T) {
	RegisterFailHandler(Fail)

	RunSpecs(t, "Docker Container Client Test Suit")
}

var _ = Describe("docker client", func() {
	It("inspects, lists and kills a container", func(ctx SpecContext) {
		const id = "valid-container-id"
		const containerID = dockerProtocolPrefix + id
		labels := map[string]string{"app": "busybox"}
		DeferCleanup(mock.With("pid", 9527))
		DeferCleanup(mock.With("labels", labels))
		DeferCleanup(mock.With("containerID", id))

		c := Client{client: &test.MockClient{}}
		Expect(c.GetPidFromContainerID(ctx, containerID)).To(Equal(uint32(9527)))
		Expect(c.GetLabelsFromContainerID(ctx, containerID)).To(Equal(labels))
		Expect(c.ListContainerIDs(ctx)).To(Equal([]string{containerID}))
		Expect(c.ContainerKillByContainerID(ctx, containerID)).To(Succeed())
	})

	Context("DockerClient GetPidFromContainerID", func() {
		It("should error with wrong protocol", func() {
			m := &test.MockClient{}
			c := Client{client: m}
			_, err := c.GetPidFromContainerID(context.TODO(), "containerd://this-is-a-wrong-protocol")
			Expect(err).NotTo(BeNil())
			Expect(fmt.Sprintf("%s", err)).To(ContainSubstring(fmt.Sprintf("expected %s but got", dockerProtocolPrefix)))
		})

		It("should error on ContainerInspectError", func() {
			errorStr := "this is a mocked error"
			defer mock.With("ContainerInspectError", errors.New(errorStr))()
			m := &test.MockClient{}
			c := Client{client: m}
			_, err := c.GetPidFromContainerID(context.TODO(), "docker://valid-container-id")
			Expect(err).NotTo(BeNil())
			Expect(fmt.Sprintf("%s", err)).To(Equal(errorStr))
		})
	})

	Context("DockerClient ContainerKillByContainerID", func() {
		It("should error on ContainerKill", func() {
			errorStr := "this is a mocked error on ContainerKill"
			m := &test.MockClient{}
			c := Client{client: m}
			defer mock.With("ContainerKillError", errors.New(errorStr))()
			err := c.ContainerKillByContainerID(context.TODO(), "docker://valid-container-id")
			Expect(err).ToNot(BeNil())
			Expect(fmt.Sprintf("%s", err)).To(Equal(errorStr))
		})

		It("should error on wrong protocol", func() {
			m := &test.MockClient{}
			c := Client{client: m}
			err := c.ContainerKillByContainerID(context.TODO(), "containerd://this-is-a-wrong-protocol")
			Expect(err).ToNot(BeNil())
			Expect(fmt.Sprintf("%s", err)).To(ContainSubstring(fmt.Sprintf("expected %s but got", dockerProtocolPrefix)))
		})

		It("should error on short protocol", func() {
			m := &test.MockClient{}
			c := Client{client: m}
			err := c.ContainerKillByContainerID(context.TODO(), "dock:")
			Expect(err).ToNot(BeNil())
			Expect(fmt.Sprintf("%s", err)).To(ContainSubstring("is not a docker container id"))
		})
	})

	Context("DockerClient GetLabelsFromContainerID", func() {
		It("should error on wrong protocol", func() {
			m := &test.MockClient{}
			c := Client{client: m}
			_, err := c.GetLabelsFromContainerID(context.Background(), "containerd://this-is-a-wrong-protocol")

			Expect(err).ToNot(BeNil())
			Expect(fmt.Sprintf("%s", err)).To(ContainSubstring(fmt.Sprintf("expected %s but got", dockerProtocolPrefix)))
		})

		It("should error on short protocol", func() {
			m := &test.MockClient{}
			c := Client{client: m}
			_, err := c.GetLabelsFromContainerID(context.TODO(), "dock:")

			Expect(err).ToNot(BeNil())
			Expect(fmt.Sprintf("%s", err)).To(ContainSubstring("is not a docker container id"))
		})
	})
})
