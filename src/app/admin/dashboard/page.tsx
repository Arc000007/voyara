import { Board, type Props } from "../../board";
export default function Dashboard(props: Props) {
  return <Board {...props} admin={true} />;
}
