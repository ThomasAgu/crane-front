"use client";
import { useParams } from "next/navigation";
import NavBar from "@/components/layout/NavBar";
import GroupDetail from "@/components/groups/GroupDetail";
import styles from "@/components/groups/groups.module.css";


export default function GroupDetailPage() {
  const params = useParams();
  const groupId = params.id as string;

  return (
    <NavBar>
      <div className={styles.mainContent}>
        <GroupDetail groupId={groupId} />
      </div>
    </NavBar>
  );
}
